import { beforeAll, afterAll, it, expect } from 'vitest';
import { startReplica } from './replica.js';
import { verifyScope, ensureIndexes } from '../../server/src/modules/access/models.js';
let fixture, m;
beforeAll(async () => {
  fixture = await startReplica();
  m = fixture.models;
}, 240000);
afterAll(async () => await fixture?.close(), 30000);
it('provisions only the ten access collections and TTL cleanup indexes', async () => {
  expect(Object.keys(m)).toHaveLength(10);
  await ensureIndexes(m);
  const collections = await fixture.connection.db.listCollections({}, { nameOnly: true }).toArray();
  expect(collections.map((c) => c.name).sort()).toEqual(
    Object.values(m)
      .map((model) => model.collection.name)
      .sort(),
  );
  for (const model of [m.Session, m.OtpChallenge])
    expect((await model.listIndexes()).some((i) => i.expireAfterSeconds === 0)).toBe(true);
  expect(
    (await m.Membership.listIndexes()).some((i) => i.unique && i.key.businessId && i.key.userId),
  ).toBe(true);
});
it('aborts real multi-document writes and permits optional mobile absence', async () => {
  const admin = {
    fullName: 'Test Admin',
    normalizedEmail: 'bootstrap@example.invalid',
    accountType: 'platform',
    platformRole: 'super_admin',
    passwordHash: 'fixture',
  };
  await expect(
    fixture.connection.transaction(async (session) => {
      await m.User.create([admin], { session });
      await m.User.create([admin], { session });
    }),
  ).rejects.toMatchObject({ code: 11000 });
  expect(await m.User.countDocuments({ normalizedEmail: admin.normalizedEmail })).toBe(0);
});
it('blocks broad database grants before provisioning', async () => {
  const db = (role) => ({
    databaseName: 'sumitr_dev',
    admin: () => ({
      command: async () => ({
        authInfo: {
          authenticatedUsers: [{}],
          authenticatedUserRoles: [{ role, db: 'sumitr_dev' }],
          authenticatedUserPrivileges: [
            {
              resource: { db: 'sumitr_dev', collection: '' },
              actions: ['find', 'insert', 'update', 'remove'],
            },
          ],
        },
      }),
    }),
  });
  for (const role of ['atlasAdmin', 'readWriteAnyDatabase', 'readWrite'])
    expect(await verifyScope(db(role), { NODE_ENV: 'development' })).toBe(role === 'readWrite');
});
import { client, pw, pair, origin, keys } from './client.js';
import bcrypt from 'bcrypt';
import { accessConfig } from '../../server/src/config/access.js';
import { sign } from '../../server/src/modules/access/sessions.js';
import { Types } from 'mongoose';
let dealer, company, member;
const mobile = '9876543210',
  credentials = { mobile, password: pw };
const login = (a, b = credentials) => a.call('/auth/dealer/login', b);
const address = { line1: 'Main Road', city: 'Pune', state: 'Maharashtra', pin: '411001' };
const mailCode = (a) => a.out.at(-1).text.match(/\b\d{6}\b/)[0];
beforeAll(async () => {
  dealer = await m.User.create({
    accountType: 'dealer',
    normalizedMobile: '+91' + mobile,
    fullName: 'Dealer Test',
    normalizedEmail: 'one@example.invalid',
    passwordHash: await bcrypt.hash(pw, 4),
    emailVerifiedAt: new Date(),
  });
  company = await m.Business.create({
    businessName: 'Test Supply',
    businessType: 'Dealer',
    contactEmail: dealer.normalizedEmail,
    contactMobile: dealer.normalizedMobile,
    address,
    status: 'active',
    ownerId: dealer._id,
    approvedAt: new Date(),
    approvedBy: new Types.ObjectId(),
  });
  member = await m.Membership.create({
    businessId: company._id,
    userId: dealer._id,
    status: 'active',
    role: 'owner',
    invitedBy: company.approvedBy,
  });
});
it('rejects weak, shared and malformed keys', () => {
  const raw = keys(),
    env = { NODE_ENV: 'production', CLIENT_URL: 'https://example.invalid' };
  for (const patch of [
    { JWT_SECRET: 'weak' },
    { OTP_SECRET: raw.JWT_SECRET },
    { MFA_ENCRYPTION_KEY: 'wrong' },
    { JWT_ACCESS_EXPIRES_IN: '2d' },
  ])
    expect(() => accessConfig({ ...raw, ...patch }, env)).toThrow();
});
it('dealer login, safe current user, sessions and logout', async () => {
  const a = client(fixture);
  const r = await login(a, { ...credentials, mobile: '+91 98765 43210' });
  expect(r.status).toBe(200);
  expect(
    r.headers['set-cookie'].every(
      (v) => v.includes('HttpOnly') && v.includes('SameSite=Strict') && v.includes('Path=/'),
    ),
  ).toBe(true);
  const self = await a.call('/auth/me');
  expect(self.body.data.mobile).toBe('+91' + mobile);
  expect(self.text).not.toMatch(/hash|digest|password|secret/i);
  expect((await a.call('/auth/sessions')).body.data.items.length).toBeGreaterThan(0);
  expect((await a.call('/auth/logout', {})).status).toBe(200);
  expect((await a.call('/auth/me')).status).toBe(401);
});
it('rejects invalid mobile, oversize bcrypt values, injected operators and malformed JWT', async () => {
  const a = client(fixture);
  for (const b of [
    { mobile: '100' },
    { mobile: { $ne: null } },
    { password: '₹'.repeat(25) },
    { password: 'tiny' },
  ])
    expect((await login(a, { ...credentials, ...b })).status).toBe(422);
  a.jar.sumitr_access = 'bad';
  expect((await a.call('/auth/me')).status).toBe(401);
});
it('hides unknown users, bad passwords and suspended accounts', async () => {
  const a = client(fixture);
  const bad = await login(a, { ...credentials, password: pw + '!' });
  expect(bad.status).toBe(401);
  expect((await login(a, { ...credentials, mobile: '8888888888' })).body.message).toBe(
    bad.body.message,
  );
  await m.User.updateOne({ _id: dealer._id }, { status: 'suspended' });
  expect((await login(a)).body.message).toBe(bad.body.message);
  await m.User.updateOne({ _id: dealer._id }, { status: 'active' });
});
it('blocks CSRF, cross-origin login, and unsafe logs', async () => {
  const a = client(fixture);
  expect(
    (await a.http.post('/api/v1/auth/dealer/login').set('origin', origin).send(credentials)).status,
  ).toBe(403);
  expect(
    (await a.call('/auth/dealer/login', credentials, 'post', { Origin: 'https://example.invalid' }))
      .status,
  ).toBe(403);
  await login(a);
  expect((await a.call('/auth/logout', {}, 'post', { 'X-CSRF-Token': 'fake' })).status).toBe(403);
  expect(
    JSON.stringify(a.logs).includes(pw) || JSON.stringify(a.logs).includes(a.jar.sumitr_access),
  ).toBe(false);
});
it('expires access, rotates refresh and revokes a replayed family', async () => {
  const a = client(fixture);
  await login(a);
  const previous = a.jar.sumitr_refresh;
  const s = await m.Session.findById((await a.call('/auth/me')).body.data.sessionId);
  a.jar.sumitr_access = sign(
    a.c,
    'access',
    { sub: dealer.id, sid: s.id, family: s.family, scope: 'dealer' },
    -1,
  );
  expect((await a.call('/auth/me')).status).toBe(401);
  expect((await a.call('/auth/refresh', {})).status).toBe(200);
  expect(a.jar.sumitr_refresh !== previous).toBe(true);
  const current = a.jar.sumitr_access;
  a.jar.sumitr_refresh = previous;
  expect((await a.call('/auth/refresh', {})).status).toBe(401);
  a.jar.sumitr_access = current;
  expect((await a.call('/auth/me')).status).toBe(401);
});
it('allows only one of two simultaneous refreshes', async () => {
  const a = client(fixture);
  await login(a);
  const rs = await Promise.all([a.call('/auth/refresh', {}), a.call('/auth/refresh', {})]);
  expect(rs.map((r) => r.status).sort()).toEqual([200, 401]);
  expect((await a.call('/auth/me')).status).toBe(401);
});
it('revokes a selected session then all sessions', async () => {
  const a = client(fixture),
    b = client(fixture, a.c);
  await login(a);
  await login(b);
  const sid = (await b.call('/auth/me')).body.data.sessionId;
  expect((await a.call('/auth/sessions/' + sid, {}, 'delete')).status).toBe(200);
  expect((await b.call('/auth/me')).status).toBe(401);
  await login(b);
  await a.call('/auth/logout-all', {});
  expect((await b.call('/auth/me')).status).toBe(401);
});
it('binds recovery to the registered email, rejects replay, and revokes all devices', async () => {
  const a = client(fixture),
    b = client(fixture, a.c);
  await login(b);
  const forgot = '/auth/password/forgot';
  expect((await a.call(forgot, { mobile, email: 'other@example.invalid' })).status).toBe(422);
  const unknown = await a.call(forgot, { mobile: '7894561230' });
  expect(a.out).toHaveLength(0);
  expect((await a.call(forgot, { mobile })).body).toEqual(unknown.body);
  expect(a.out[0].to).toBe(dealer.normalizedEmail);
  const code = mailCode(a);
  expect((await a.call('/auth/password/verify', { mobile, code })).status).toBe(200);
  const grant = a.jar.sumitr_grant;
  expect((await a.call('/auth/password/reset', pair)).status).toBe(200);
  a.jar.sumitr_grant = grant;
  expect((await a.call('/auth/password/reset', pair)).status).toBe(400);
  expect((await b.call('/auth/me')).status).toBe(401);
});
it('limits repeated logins before password work', async () => {
  const a = client(fixture);
  for (let i = 0; i < 15; i++) await login(a, {});
  expect((await login(a)).status).toBe(429);
});
import { approve, manageInvite } from '../../server/src/modules/access/onboarding.js';
const owner = (n) => ({
  businessName: 'Test ' + n,
  fullName: 'Example Owner',
  businessType: 'Retail',
  mobile: '+917900000' + String(n).padStart(3, '0'),
  email: 'demo' + n + '@example.invalid',
  address,
});
const actor = (a) => ({
  ...a.deps,
  requestId: 'test',
  actor: { user: { _id: company.approvedBy, accountType: 'platform' } },
});
const getToken = (a) => a.out.at(-1).text.match(/#([\w-]{43})/)[1];
async function invite(a, n) {
  const r = await approve(actor(a), owner(n), true);
  return { token: getToken(a), id: r.invitation.id, businessId: r.businessId };
}
const validate = '/invitations/validate',
  send = '/invitations/request-otp',
  verify = '/invitations/verify-otp',
  activate = '/invitations/activate';
async function verifyInvite(a, token) {
  expect((await a.call(send, { token })).status).toBe(200);
  expect((await a.call(verify, { token, code: mailCode(a) })).status).toBe(200);
}
it('accepts normalized requests, validates GSTIN and blocks duplicate approval', async () => {
  const a = client(fixture),
    body = owner(1);
  expect((await a.call('/access-requests', { ...body, gstin: 'bad' })).status).toBe(422);
  expect((await a.call('/access-requests', body)).status).toBe(201);
  expect(
    (await a.call('/access-requests', { ...body, email: body.email.toUpperCase() })).status,
  ).toBe(409);
  const pending = await m.AccessRequest.findOne({ normalizedEmail: body.email });
  expect(await m.Business.exists({ contactEmail: body.email })).toBeNull();
  const ctx = { ...actor(a), id: pending.id };
  expect((await a.call('/admin/access-requests/' + pending.id + '/approve', {})).status).toBe(401);
  const result = await Promise.allSettled([approve(ctx, {}), approve(ctx, {})]);
  expect(result.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  expect(await m.Business.countDocuments({ contactEmail: body.email })).toBe(1);
  expect(a.out.length).toBe(1);
});
it('replaces invitation tokens, enforces expiry and revocation', async () => {
  const a = client(fixture);
  const { token, id } = await invite(a, 2);
  expect((await a.call(validate, { token })).status).toBe(200);
  await m.Invitation.updateOne({ _id: id }, { expiresAt: new Date(0) });
  expect((await a.call(validate, { token })).status).toBe(400);
  const x = { ...actor(a), id };
  await manageInvite(x, true);
  expect((await a.call(validate, { token })).status).toBe(400);
  const next = getToken(a);
  expect((await a.call(validate, { token: next })).status).toBe(200);
  await manageInvite(x);
  expect((await a.call(validate, { token: next })).status).toBe(400);
});
it('expires OTPs, binds purpose, rejects reuse and enforces five attempts with cooldown', async () => {
  const a = client(fixture);
  const { token, id } = await invite(a, 3);
  const sent = await a.call(send, { token });
  const code = mailCode(a);
  expect(sent.text.includes(code)).toBe(false);
  expect((await a.call(send, { token })).status).toBe(429);
  expect((await a.call('/auth/password/verify', { mobile, code })).status).toBe(400);
  for (let i = 0; i < 5; i++)
    expect(
      (await a.call(verify, { token, code: code === '123456' ? '000000' : '123456' })).status,
    ).toBe(400);
  expect((await a.call(verify, { token, code })).status).toBe(400);
  await m.OtpChallenge.updateOne({ invitationId: id }, { nextSendAt: new Date(0) });
  await a.call(send, { token });
  await m.OtpChallenge.updateOne({ invitationId: id }, { expiresAt: new Date(0) });
  expect((await a.call(verify, { token, code: mailCode(a) })).status).toBe(400);
});
it('commits only one concurrent activation, then permits mobile login', async () => {
  const a = client(fixture);
  const { token, id } = await invite(a, 4);
  await verifyInvite(a, token);
  expect((await a.call(verify, { token, code: mailCode(a) })).status).toBe(400);
  expect((await a.call(activate, { token, ...pair, role: 'owner' })).status).toBe(422);
  const results = await Promise.all([
    a.call(activate, { token, ...pair }),
    a.call(activate, { token, ...pair }),
  ]);
  expect(results.map((x) => x.status).sort()).toEqual([200, 400]);
  expect((await m.Invitation.findById(id)).consumedAt).toBeTruthy();
  expect((await a.call(validate, { token })).status).toBe(400);
  expect((await login(a, { mobile: owner(4).mobile, password: pw })).status).toBe(200);
});
it('reports delivery failures after commit', async () => {
  const a = client(fixture);
  const ctx = actor(a);
  ctx.transport = null;
  const result = await approve(ctx, owner(5), true);
  expect(result.delivery).toBe('unavailable');
  expect(
    await m.Business.exists({ _id: result.businessId, status: 'pending_activation' }),
  ).toBeTruthy();
});
import { bootstrap, openSecret } from '../../server/src/modules/access/mfa.js';
import { promptBootstrap } from '../../server/src/modules/access/adminPrompt.js';
import { PassThrough } from 'node:stream';
import { generateSync } from 'otplib';
const adminInput = { email: 'root@example.invalid', password: pw };
const adminLogin = (a) => a.call('/auth/admin/login', adminInput);
let admin, adminUser, backupCodes, totpSecret;
const mfaPath = '/auth/admin/mfa/';
it('bootstraps a unique super admin and restricts pre-MFA sessions', async () => {
  admin = client(fixture);
  const fields = { ...adminInput, fullName: 'Test Root' };
  const ctx = { ...admin.deps, requestId: 'test' };
  const stdin = Object.assign(new PassThrough(), { isTTY: true });
  let displayed = '';
  const prompt = promptBootstrap(ctx, stdin, {
    isTTY: true,
    write: (s) => {
      displayed += s;
    },
  });
  for (const value of [fields.fullName, fields.email, fields.password, fields.password]) {
    await new Promise((resolve) => setImmediate(resolve));
    stdin.write(value + '\r');
  }
  await prompt;
  expect(displayed.includes(pw)).toBe(false);
  expect(displayed.includes('Confirm password')).toBe(true);
  await expect(bootstrap(ctx, fields)).rejects.toMatchObject({ status: 409 });
  adminUser = await m.User.findOne({ normalizedEmail: adminInput.email });
  expect((await adminLogin(admin)).body.data.mfa).toBe('setup');
  expect((await admin.call('/auth/me')).status).toBe(401);
  expect((await admin.call('/admin/access-requests')).status).toBe(401);
  expect(
    (await admin.call(mfaPath + 'setup', {})).body.data.qr.startsWith('data:image/png;base64,'),
  ).toBe(true);
  const record = await m.MfaCredential.findOne({ userId: adminUser._id }).select(
    '+encryptedSecret',
  );
  totpSecret = openSecret(admin.c, record);
  expect(record.encryptedSecret.includes(totpSecret)).toBe(false);
  expect((await m.MfaCredential.findById(record._id)).encryptedSecret === undefined).toBe(true);
});
it('checks initial TOTP before issuing an admin session and ten recovery codes', async () => {
  const code = generateSync({ secret: totpSecret });
  const bad = code === '000000' ? '111111' : '000000';
  expect((await admin.call(mfaPath + 'confirm', { code: bad })).status).toBe(400);
  expect((await admin.call('/auth/me')).status).toBe(401);
  const r = await admin.call(mfaPath + 'confirm', { code });
  expect(r.status).toBe(200);
  backupCodes = r.body.data.recoveryCodes;
  expect(new Set(backupCodes).size).toBe(10);
  expect((await admin.call('/auth/me')).body.data.role).toBe('super_admin');
  expect((await admin.call(mfaPath + 'confirm', { code })).status).toBe(401);
});
it('rejects expired time steps and replay then verifies a new TOTP', async () => {
  const a = client(fixture, admin.c);
  expect((await adminLogin(a)).body.data.mfa).toBe('verify');
  const step = (await m.MfaCredential.findOne({ userId: adminUser._id })).lastStep;
  for (const n of [-10, 0, 1]) {
    const r = await a.call(mfaPath + 'verify', {
      code: generateSync({ secret: totpSecret, epoch: (step + n) * 30 }),
    });
    expect(r.status).toBe(n === 1 ? 200 : 400);
  }
});
it('consumes each hashed recovery code once and requires a fresh password challenge', async () => {
  const a = client(fixture, admin.c);
  const body = { code: backupCodes[0] };
  expect((await a.call(mfaPath + 'recovery', body)).status).toBe(401);
  await adminLogin(a);
  expect((await a.call(mfaPath + 'recovery', body)).status).toBe(200);
  await adminLogin(a);
  expect((await a.call(mfaPath + 'recovery', body)).status).toBe(400);
  expect(await m.RecoveryCode.countDocuments({ userId: adminUser._id, consumedAt: null })).toBe(9);
});
const patch = (a, path, b) => a.call(path, b, 'patch');
const staffInvite = (n) => {
  const { email, mobile, fullName } = owner(n);
  return { email, mobile, fullName, role: 'manager' };
};
const inviteStaff = '/business/staff/invite';
const directory = '/business/staff';
const adminBusiness = (id) => '/admin/businesses/' + id;
const requestPath = '/admin/access-requests';
const readSeats = async (a) => (await a.call(directory)).body.data.seats;
async function signed(n) {
  const a = client(fixture, admin.c);
  expect((await login(a, n ? { mobile: owner(n).mobile, password: pw } : credentials)).status).toBe(
    200,
  );
  return a;
}
let aTeam, bTeam, staffAccount, staffMember, pendingId, businessB;
it('enforces the MFA admin scope and approval, rejection and direct invitation contracts', async () => {
  expect((await admin.call('/business/profile')).status).toBe(403);
  for (const n of [6, 7]) {
    expect((await admin.call('/access-requests', owner(n))).status).toBe(201);
    const page = await admin.call(requestPath + '?q=demo' + n + '&status=pending&limit=1');
    expect(page.status).toBe(200);
    const id = page.body.data.items[0].id;
    expect((await admin.call(requestPath + '/' + id)).status).toBe(200);
    const path = requestPath + '/' + id;
    if (n === 6) expect((await admin.call(path + '/approve', {})).status).toBe(200);
    else {
      expect((await admin.call(path + '/reject', {})).status).toBe(422);
      expect((await admin.call(path + '/reject', { reason: 'Incomplete address' })).status).toBe(
        200,
      );
    }
  }
  const r = await admin.call('/admin/businesses/invite', owner(8));
  expect(r.status).toBe(201);
  expect(r.body.data.delivery).toBe('accepted');
  expect((await admin.call(adminBusiness(r.body.data.businessId))).body.data.staffLimit).toBe(5);
  expect(
    (await admin.call('/admin/invitations/' + r.body.data.invitation.id + '/resend', {})).status,
  ).toBe(200);
  expect(
    (await admin.call('/admin/invitations/' + r.body.data.invitation.id + '/revoke', {})).status,
  ).toBe(200);
});
it('restricts catalogue and support roles and rejects dealer administration', async () => {
  aTeam = await signed();
  bTeam = await signed(4);
  businessB = (await bTeam.call('/auth/me')).body.data.business.id;
  expect((await aTeam.call('/admin/businesses')).status).toBe(403);
  expect((await aTeam.call(requestPath + '/' + member.id + '/approve', {})).status).toBe(403);
  for (const platformRole of ['support_agent', 'catalogue_manager']) {
    await m.User.updateOne({ _id: adminUser._id }, { platformRole });
    expect((await admin.call('/admin/businesses')).status).toBe(403);
  }
  await m.User.updateOne({ _id: adminUser._id }, { platformRole: 'super_admin' });
});
it('rejects foreign IDs, owner edits, forged business context and cross-business writes', async () => {
  expect((await aTeam.call(directory + '?businessId=' + businessB)).status).toBe(422);
  expect(
    (await aTeam.call(directory, undefined, 'get', { 'X-Business-Id': businessB })).status,
  ).toBe(403);
  expect(
    (await patch(aTeam, '/business/profile', { businessId: businessB, businessName: 'Changed' }))
      .status,
  ).toBe(422);
  expect(
    (await aTeam.call(inviteStaff, { ...staffInvite(20), businessId: businessB })).status,
  ).toBe(422);
  expect((await aTeam.call(inviteStaff, { ...staffInvite(20), role: 'owner' })).status).toBe(422);
  expect(
    (await aTeam.call(directory + '/' + member.id + '/suspend', { reason: 'Invalid target' }))
      .status,
  ).toBe(404);
  expect((await bTeam.call('/business/profile')).body.data.businessName).toBe(
    owner(4).businessName,
  );
  expect((await patch(aTeam, '/business/profile', { businessName: 'New name' })).status).toBe(200);
});
it('reserves a final seat atomically under concurrent invitations', async () => {
  expect(
    (await patch(admin, adminBusiness(company.id) + '/staff-limit', { staffLimit: 1 })).status,
  ).toBe(200);
  const rs = await Promise.all(
    [20, 21, 22, 23].map((n) => aTeam.call(inviteStaff, staffInvite(n))),
  );
  expect(rs.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  pendingId = rs.find((r) => r.status === 201).body.data.invitation.id;
  expect(await readSeats(aTeam)).toMatchObject({ reserved: 1, active: 0, available: 0 });
  expect((await bTeam.call('/business/invitations')).body.data.items.length).toBe(0);
  expect((await bTeam.call('/business/invitations/' + pendingId + '/revoke', {})).status).toBe(404);
});
it('releases revoked and expired seats without TTL cleanup', async () => {
  expect((await aTeam.call('/business/invitations/' + pendingId + '/revoke', {})).status).toBe(200);
  const r = await aTeam.call(inviteStaff, staffInvite(24));
  expect(r.status).toBe(201);
  await m.Invitation.updateOne({ _id: r.body.data.invitation.id }, { expiresAt: new Date(0) });
  expect((await readSeats(aTeam)).available).toBe(1);
  expect((await aTeam.call(inviteStaff, staffInvite(25))).status).toBe(201);
  const token = getToken(aTeam);
  const guest = client(fixture, admin.c);
  await verifyInvite(guest, token);
  expect((await guest.call(activate, { token, ...pair })).status).toBe(200);
  expect(await readSeats(aTeam)).toMatchObject({ reserved: 0, active: 1, available: 0 });
  staffAccount = await signed(25);
  staffMember = (await aTeam.call(directory)).body.data.items.find((i) => i.role === 'manager');
});
it('enforces permission ceilings and immediately applies restricted access', async () => {
  const p = directory + '/' + staffMember.id + '/permissions';
  expect((await patch(bTeam, p, { permissions: [] })).status).toBe(404);
  expect((await patch(staffAccount, p, { permissions: [] })).status).toBe(403);
  expect((await patch(aTeam, p, { role: 'owner' })).status).toBe(422);
  expect((await patch(aTeam, p, { permissions: ['platform.business.read'] })).status).toBe(403);
  expect((await patch(aTeam, p, { permissions: ['business.staff.manage'] })).status).toBe(403);
  expect((await staffAccount.call(directory)).status).toBe(200);
  expect((await patch(aTeam, p, { permissions: ['business.profile.read'] })).status).toBe(200);
  expect((await staffAccount.call(directory)).status).toBe(403);
  expect((await bTeam.call(directory)).body.data.items.some((i) => i.id === staffMember.id)).toBe(
    false,
  );
});
it('preserves over-limit staff, revokes suspended sessions, rechecks seats on reactivation', async () => {
  const limitPath = adminBusiness(company.id) + '/staff-limit';
  const p = directory + '/' + staffMember.id;
  expect((await patch(admin, limitPath, { staffLimit: 0 })).body.data.overLimit).toBe(true);
  expect((await staffAccount.call('/business/profile')).status).toBe(200);
  expect((await aTeam.call(inviteStaff, staffInvite(26))).status).toBe(409);
  const reason = { reason: 'Staff change' };
  expect((await aTeam.call(p + '/suspend', reason)).status).toBe(200);
  expect((await staffAccount.call('/auth/me')).status).toBe(401);
  expect((await aTeam.call(p + '/reactivate', reason)).status).toBe(409);
  await patch(admin, limitPath, { staffLimit: 2 });
  expect((await aTeam.call(p + '/reactivate', reason)).status).toBe(200);
  expect((await staffAccount.call('/auth/me')).status).toBe(401);
});
it('requires verified invitation ownership AND signed-in consent for an existing identity', async () => {
  const { fullName, email, mobile } = owner(4);
  expect(
    (await aTeam.call(inviteStaff, { fullName, email, mobile, role: 'sales_staff' })).status,
  ).toBe(201);
  const token = getToken(aTeam);
  const stranger = client(fixture, admin.c);
  await verifyInvite(stranger, token);
  expect((await stranger.call(activate, { token, consent: true })).status).toBe(403);
  expect((await stranger.call(activate, { token, ...pair })).status).toBe(409);
  Object.assign(bTeam.jar, { sumitr_grant: stranger.jar.sumitr_grant });
  expect((await bTeam.call(activate, { token, consent: true })).status).toBe(200);
  bTeam = await signed(4);
  const choices = (await bTeam.call('/auth/me')).body.data.workspaces;
  expect(choices).toHaveLength(2);
  expect((await bTeam.call('/auth/switch', { membershipId: member.id })).status).toBe(401);
  expect(
    (
      await bTeam.call('/auth/switch', {
        membershipId: choices.find((v) => v.name === 'New name').membershipId,
      })
    ).status,
  ).toBe(200);
  expect((await bTeam.call(directory)).status).toBe(403);
});
it('blocks business login, sessions, staff activation and stale refresh after suspension', async () => {
  await patch(admin, adminBusiness(company.id) + '/staff-limit', { staffLimit: 3 });
  await aTeam.call(inviteStaff, staffInvite(27));
  const token = getToken(aTeam);
  const guest = client(fixture, admin.c);
  await verifyInvite(guest, token);
  const p = adminBusiness(company.id);
  expect((await admin.call(p + '/suspend', {})).status).toBe(422);
  expect((await admin.call(p + '/suspend', { reason: 'Access review' })).status).toBe(200);
  expect((await aTeam.call(directory)).status).toBe(401);
  expect((await login(client(fixture, admin.c))).status).toBe(401);
  expect((await guest.call(activate, { token, ...pair })).status).toBe(404);
  expect((await admin.call(p + '/reactivate', { reason: 'Review resolved' })).status).toBe(200);
  expect((await aTeam.call('/auth/refresh', {})).status).toBe(401);
  expect((await aTeam.call('/auth/me')).status).toBe(401);
});
it('keeps audit trails free of submitted secrets', async () => {
  const records = await m.AuditLog.find().lean();
  expect(records.map((r) => r.action)).toEqual(
    expect.arrayContaining([
      'admin.bootstrap',
      'login.succeeded',
      'login.failed',
      'mfa.failed',
      'mfa.enrolled',
      'mfa.recovery.used',
      'staff.permissions',
      'business.suspended',
      'request.approved',
      'request.rejected',
      'account.activated',
      'refresh.reuse',
    ]),
  );
  const text = JSON.stringify(records);
  expect(
    [pw, totpSecret, backupCodes[0], admin.jar.sumitr_access].some((s) => text.includes(s)),
  ).toBe(false);
});
it('authenticates as a scoped role and refuses both outside-scope reads on the isolated replica', async () => {
  const db = fixture.connection.db;
  expect(await verifyScope(db, { NODE_ENV: 'production' })).toBe(true);
  const outside = fixture.connection.getClient().db('outside_' + new Types.ObjectId());
  for (const command of [
    { find: 'probe', filter: {}, batchSize: 0, singleBatch: true },
    { listCollections: 1, filter: { name: 'probe' }, nameOnly: true, authorizedCollections: false },
  ])
    await expect(outside.command(command)).rejects.toMatchObject({ code: 13 });
});
it('requires the scoped deployment before opening private operations', async () => {
  const x = client(fixture);
  x.deps.ready = () => false;
  expect((await login(x)).status).toBe(503);
  expect((await x.call('/health')).status).toBe(200);
  expect((await x.call('/ready')).status).toBe(200);
});
it('applies Secure cookies in production and refuses JWT claim and algorithm substitutions', async () => {
  const x = client(fixture, { ...admin.c, secure: true });
  const response = await login(x);
  expect(response.status).toBe(200);
  expect(
    response.headers['set-cookie'].every(
      (s) => s.startsWith('__Host-') && s.includes('Secure') && s.includes('HttpOnly'),
    ),
  ).toBe(true);
  const name = '__Host-sumitr_access';
  const jwt = (await import('jsonwebtoken')).default;
  const original = jwt.decode(x.jar[name]);
  for (const changes of [
    { aud: 'wrong' },
    { iss: 'wrong' },
    { kind: 'refresh' },
    { sid: 'not-an-id' },
    { scope: 'platform' },
    { exp: undefined },
  ]) {
    const claims = { ...original, ...changes };
    if (!claims.exp) delete claims.exp;
    x.jar[name] = jwt.sign(claims, x.c.JWT_SECRET, { algorithm: 'HS256' });
    expect((await x.call('/auth/me')).status).toBe(401);
  }
  x.jar[name] = jwt.sign(original, x.c.JWT_SECRET, { algorithm: 'HS384' });
  expect((await x.call('/auth/me')).status).toBe(401);
});
it('revokes sessions on account suspension and requires new login after reactivation', async () => {
  const x = await signed();
  const p = '/admin/accounts/' + dealer.id;
  const b = { reason: 'Owner identity review' };
  expect((await x.call(p + '/suspend', b)).status).toBe(403);
  expect((await admin.call(p + '/suspend', b)).status).toBe(200);
  expect((await x.call('/auth/me')).status).toBe(401);
  expect((await admin.call(p + '/reactivate', b)).status).toBe(200);
  expect((await x.call('/auth/refresh', {})).status).toBe(401);
  expect((await admin.call('/admin/accounts/' + adminUser.id + '/suspend', b)).status).toBe(404);
});
it('requires the old password, clears all active sessions, and sends a security notification', async () => {
  const x = await signed(),
    y = await signed();
  const path = '/auth/password/change';
  expect((await x.call(path, { currentPassword: pw + 'wrong', ...pair })).status).toBe(403);
  const replacement = pw + '3';
  expect(
    (
      await x.call(path, {
        currentPassword: pw,
        password: replacement,
        confirmPassword: replacement,
      })
    ).status,
  ).toBe(200);
  expect(x.out.at(-1).subject).toMatch(/security/i);
  expect((await y.call('/auth/me')).status).toBe(401);
  expect((await login(y)).status).toBe(401);
  expect((await login(y, { mobile, password: replacement })).status).toBe(200);
});
it('enforces authorization expiry independently of TTL deletion', async () => {
  const x = client(fixture);
  const { token } = await invite(x, 55);
  await verifyInvite(x, token);
  const i = await m.Invitation.findOne({ normalizedEmail: owner(55).email });
  await m.OtpChallenge.updateOne({ invitationId: i._id }, { expiresAt: new Date(0) });
  expect((await x.call(activate, { ...pair, token })).status).toBe(400);
  expect(await m.Membership.countDocuments({ businessId: i.businessId })).toBe(0);
});
it('requires full MFA, the password and an unused code for authenticator replacement', async () => {
  const x = client(fixture, admin.c),
    path = mfaPath + 'reset';
  const body = { currentPassword: pw, code: backupCodes[1] };
  await adminLogin(x);
  expect((await x.call(path, body)).status).toBe(401);
  expect((await admin.call(path, { ...body, code: backupCodes[0] })).status).toBe(400);
  expect((await admin.call(path, body)).status).toBe(200);
  expect((await admin.call('/auth/me')).status).toBe(401);
  expect(await m.RecoveryCode.countDocuments({ userId: adminUser._id, consumedAt: null })).toBe(0);
  expect((await adminLogin(x)).body.data.mfa).toBe('setup');
  expect(await m.AuditLog.exists({ action: 'mfa.reset' })).toBeTruthy();
});

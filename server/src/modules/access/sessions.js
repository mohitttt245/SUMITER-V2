import bcrypt from 'bcrypt';
import { page } from './directory.js';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import {
  random,
  digest,
  until,
  same,
  denied,
  invalid,
  insert,
  transaction,
  audit,
  hash,
  clearAuth,
  setCookie,
  pick,
  missing,
  fail,
} from './shared.js';
import { deliver, issueOtp, verifyOtp, consumeGrant } from './email.js';

const active = () => ({ revokedAt: null, expiresAt: { $gt: new Date() } });
const signing = (c, kind) =>
  kind === 'access'
    ? c.JWT_SECRET
    : kind === 'refresh'
      ? c.JWT_REFRESH_SECRET
      : c.MFA_CHALLENGE_SECRET;
export function sign(c, kind, payload, life) {
  return jwt.sign({ ...payload, kind }, signing(c, kind), {
    algorithm: 'HS256',
    issuer: c.JWT_ISSUER,
    audience: c.JWT_AUDIENCE,
    expiresIn: life,
    jwtid: random(),
  });
}
export function decode(ctx, kind) {
  const { c, jar } = ctx;
  try {
    const v = jwt.verify(jar[kind], signing(c, kind), {
      algorithms: ['HS256'],
      issuer: c.JWT_ISSUER,
      audience: c.JWT_AUDIENCE,
    });
    if (
      v.kind !== kind ||
      !Number.isInteger(v.exp) ||
      !v.jti ||
      !Types.ObjectId.isValid(v.sub) ||
      (kind !== 'mfa' && (!Types.ObjectId.isValid(v.sid) || !v.family))
    )
      denied();
    return v;
  } catch {
    denied();
  }
}
export async function authenticate(ctx, kind = 'access', t) {
  const v = decode(ctx, kind),
    { m } = ctx;
  const session = await m.Session.findOne({
    _id: v.sid,
    userId: v.sub,
    scope: v.scope,
    family: v.family,
    ...active(),
  })
    .select('+refreshDigest')
    .session(t);
  if (!session) denied();
  const user = await m.User.findOne({
    _id: v.sub,
    status: 'active',
    accountType: session.scope,
    authVersion: session.version,
  }).session(t);
  if (!user) denied();
  let membership, business;
  if (session.scope === 'platform') {
    if (!session.mfaVerifiedAt) denied();
  } else {
    membership = await m.Membership.findOne({
      _id: session.membershipId,
      userId: user._id,
      businessId: session.businessId,
      status: 'active',
    }).session(t);
    if (!membership) denied();
    business = await m.Business.findOne({ _id: membership.businessId, status: 'active' }).session(
      t,
    );
    if (!business) denied();
  }
  ctx.actor = { user, session, business, membership };
  return ctx.actor;
}
function tokens(ctx, s) {
  const { c } = ctx;
  const payload = { sub: String(s.userId), sid: String(s._id), family: s.family, scope: s.scope };
  const life = Math.floor((s.expiresAt.getTime() - Date.now()) / 1000);
  if (life < 1) denied();
  const accessLife = Math.min(c.JWT_ACCESS_EXPIRES_IN, life);
  const refresh = sign(c, 'refresh', payload, life);
  return {
    refreshDigest: digest(refresh),
    send() {
      setCookie(ctx, 'access', sign(c, 'access', payload, accessLife), accessLife);
      setCookie(ctx, 'refresh', refresh, life);
    },
  };
}
export async function issueSession(ctx, account, t, membershipId) {
  const { m, c } = ctx;
  const user = await m.User.findOneAndUpdate(
    { _id: account._id, authVersion: account.authVersion, status: 'active' },
    { $set: { lastLoginAt: new Date() } },
    { session: t, returnDocument: 'after' },
  );
  if (!user) denied();
  let membership;
  if (user.accountType === 'dealer') {
    const own = await m.Membership.find({
      userId: user._id,
      status: 'active',
      ...(membershipId ? { _id: membershipId } : {}),
    })
      .sort({ _id: 1 })
      .session(t);
    for (const member of own) {
      const business = await m.Business.findOneAndUpdate(
        { _id: member.businessId, status: 'active' },
        { $inc: { revision: 1 } },
        { session: t },
      );
      if (business) {
        membership = member;
        break;
      }
    }
    if (!membership) denied();
  }
  const data = {
    _id: new Types.ObjectId(),
    userId: user._id,
    scope: user.accountType,
    version: user.authVersion,
    device: ctx.device,
    membershipId: membership?._id,
    businessId: membership?.businessId,
    family: random(),
    lastUsedAt: new Date(),
    expiresAt: until(c.JWT_REFRESH_EXPIRES_IN),
    mfaVerifiedAt: membership ? undefined : new Date(),
  };
  const pair = tokens(ctx, data);
  const session = await insert(m.Session, { ...data, refreshDigest: pair.refreshDigest }, t);
  ctx.actor = { user, session, membership };
  await audit(ctx, 'login.succeeded', 'Session', session._id, t);
  return pair;
}
const dummies = new Map();
export async function login(ctx, input, scope) {
  const platform = scope === 'platform';
  const filter = platform ? { normalizedEmail: input.email } : { normalizedMobile: input.mobile };
  const user = await ctx.m.User.findOne({ ...filter, accountType: scope }).select('+passwordHash');
  const n = ctx.c.BCRYPT_ROUNDS;
  if (!dummies.has(n)) dummies.set(n, bcrypt.hash(random(), n));
  const valid = await bcrypt.compare(input.password, user?.passwordHash || (await dummies.get(n)));
  if (!valid || !user || user.status !== 'active' || !user.emailVerifiedAt) {
    await audit(ctx, 'login.failed', 'User', user?._id);
    denied();
  }
  if (platform) return ctx.challenge(ctx, user);
  try {
    const result = await transaction(ctx, (t) => issueSession(ctx, user, t, input.membershipId));
    setCookie(ctx, 'mfa', '', 0);
    result.send();
    return { signedIn: true };
  } catch (e) {
    if (e.status === 401) await audit(ctx, 'login.failed', 'User', user._id);
    throw e;
  }
}
export async function revoke(ctx, filter, reason, t) {
  return ctx.m.Session.updateMany(
    { ...filter, revokedAt: null },
    { $set: { revokedAt: new Date(), revocationReason: reason } },
    { session: t },
  );
}
export async function refresh(ctx) {
  const result = await transaction(ctx, async (t) => {
    const { session: s } = await authenticate(ctx, 'refresh', t);
    if (!same(digest(ctx.jar.refresh), s.refreshDigest)) {
      await revoke(ctx, { _id: s._id }, 'refresh_reuse', t);
      await audit(ctx, 'refresh.reuse', 'Session', s._id, t);
      return null;
    }
    const pair = tokens(ctx, s);
    const success = await ctx.m.Session.updateOne(
      { _id: s._id, ...active(), refreshDigest: s.refreshDigest },
      { $set: { refreshDigest: pair.refreshDigest, lastUsedAt: new Date() } },
      { session: t },
    );
    if (!success.modifiedCount) denied();
    return pair;
  });
  if (!result) {
    clearAuth(ctx);
    denied();
  }
  result.send();
  return { refreshed: true };
}
export async function me(ctx) {
  const { user, session, membership, business } = ctx.actor;
  const result = {
    id: user.id,
    fullName: user.fullName,
    email: user.normalizedEmail,
    mobile: user.normalizedMobile,
    scope: session.scope,
    role: membership?.role ?? user.platformRole,
    permissions: ctx.permissions,
    sessionId: session.id,
  };
  if (business) {
    result.business = { id: business.id, name: business.businessName };
    const memberships = await ctx.m.Membership.find({ userId: user._id, status: 'active' }).select(
      'businessId',
    );
    const own = await ctx.m.Business.find({
      _id: { $in: memberships.map((x) => x.businessId) },
      status: 'active',
    }).select('businessName');
    result.workspaces = own.map((b) => ({
      membershipId: memberships.find((x) => x.businessId.equals(b._id)).id,
      name: b.businessName,
    }));
  }
  return result;
}
export async function listSessions(ctx, input) {
  return page(ctx.m.Session, { userId: ctx.actor.user._id, ...active() }, input, (s) => ({
    id: s.id,
    ...pick(s, ['device', 'createdAt', 'lastUsedAt', 'expiresAt']),
    current: s.id === ctx.actor.session.id,
  }));
}
export async function logout(ctx, all = false, id) {
  const { session, user } = ctx.actor;
  const target = id || session.id;
  await transaction(ctx, async (t) => {
    if (all)
      await ctx.m.User.updateOne({ _id: user._id }, { $inc: { authVersion: 1 } }, { session: t });
    const r = await revoke(
      ctx,
      { userId: user._id, ...(all ? {} : { _id: target }) },
      all ? 'logout_all' : id ? 'revoked' : 'logout',
      t,
    );
    if (id && !r.matchedCount) missing();
    await audit(ctx, all ? 'logout.all' : id ? 'session.revoked' : 'logout', 'Session', target, t);
  });
  if (all || target === session.id) clearAuth(ctx);
  return { revoked: true };
}
export async function switchBusiness(ctx, { membershipId }) {
  if (ctx.actor.user.accountType !== 'dealer') fail();
  const { session, user } = ctx.actor;
  const pair = await transaction(ctx, async (t) => {
    await revoke(ctx, { _id: session._id }, 'switch', t);
    return issueSession(ctx, user, t, membershipId);
  });
  pair.send();
  return { switched: true };
}
export async function recovery(ctx, input, verify = false) {
  const account = await ctx.m.User.findOne({
    normalizedMobile: input.mobile,
    accountType: 'dealer',
    status: 'active',
    emailVerifiedAt: { $ne: null },
  });
  if (!account) {
    if (verify) invalid();
    return { requested: true };
  }
  const flow = {
    purpose: 'recovery',
    binding: 'reset:' + account.id,
    userId: account._id,
    version: account.authVersion,
    to: account.normalizedEmail,
  };
  if (verify) return verifyOtp(ctx, { ...flow, code: input.code });
  await issueOtp(ctx, flow);
  return { requested: true };
}
export async function changePassword(ctx, input, reset = false) {
  if (!reset) {
    const account = await ctx.m.User.findById(ctx.actor.user._id).select('+passwordHash');
    if (!account || !(await bcrypt.compare(input.currentPassword, account.passwordHash)))
      fail(403, 'INVALID_CREDENTIALS', 'Check your password.');
  }
  const passwordHash = await hash(ctx.c, input.password);
  const changed = await transaction(ctx, async (t) => {
    const proof = reset ? await consumeGrant(ctx, 'recovery', t) : ctx.actor.session;
    const user = await ctx.m.User.findOneAndUpdate(
      {
        _id: proof.userId,
        status: 'active',
        authVersion: proof.version,
        ...(reset ? { accountType: 'dealer' } : {}),
      },
      { $inc: { authVersion: 1 }, $set: { passwordHash, passwordChangedAt: new Date() } },
      { session: t },
    );
    if (!user) invalid();
    await revoke(ctx, { userId: user._id }, 'password_changed', t);
    await audit(ctx, reset ? 'password.reset' : 'password.changed', 'User', user._id, t);
    return user;
  });
  clearAuth(ctx);
  await deliver(
    ctx,
    changed.normalizedEmail,
    'security',
    'Your SUMITR password was changed and your sessions were signed out.',
  );
  return { changed: true };
}

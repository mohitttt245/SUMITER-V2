import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { generateSecret, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { z } from 'zod';
import { sign, decode, issueSession, revoke } from './sessions.js';
import bcrypt from 'bcrypt';
import { deliver } from './email.js';
import {
  setCookie,
  clearAuth,
  hash,
  text,
  email,
  password,
  random,
  digest,
  keyed,
  audit,
  transaction,
  insert,
  conflict,
  denied,
  invalid,
  parse,
  otp,
  fail,
} from './shared.js';
export async function bootstrap(ctx, fields) {
  const data = parse(z.strictObject({ fullName: text(), email, password }), fields);
  const passwordHash = await hash(ctx.c, data.password);
  await transaction(ctx, async (t) => {
    if (
      await ctx.m.User.exists({ accountType: 'platform', platformRole: 'super_admin' }).session(t)
    )
      conflict();
    const user = await insert(
      ctx.m.User,
      {
        bootstrap: true,
        accountType: 'platform',
        platformRole: 'super_admin',
        normalizedEmail: data.email,
        fullName: data.fullName,
        passwordHash,
        emailVerifiedAt: new Date(),
        passwordChangedAt: new Date(),
      },
      t,
    );
    await audit({ ...ctx, scope: 'system' }, 'admin.bootstrap', 'User', user._id, t);
  });
}
export async function challenge(ctx, user) {
  const enrolled = await ctx.m.MfaCredential.exists({ userId: user._id, status: 'enabled' });
  const seconds = ctx.c.MFA_CHALLENGE_EXPIRES_IN_MINUTES * 60;
  const nonce = random();
  const changed = await ctx.m.User.updateOne(
    { _id: user._id, status: 'active', authVersion: user.authVersion },
    { $set: { mfaNonce: digest(nonce) } },
  );
  if (!changed.modifiedCount) denied();
  const token = sign(
    ctx.c,
    'mfa',
    { sub: user.id, nonce, version: user.authVersion, stage: enrolled ? 'verify' : 'setup' },
    seconds,
  );
  clearAuth(ctx);
  setCookie(ctx, 'mfa', token, seconds);
  return { mfa: enrolled ? 'verify' : 'setup' };
}
const pending = (v) => ({
  _id: v.sub,
  accountType: 'platform',
  status: 'active',
  authVersion: v.version,
  mfaNonce: digest(v.nonce),
});
const key = (c) => Buffer.from(c.MFA_ENCRYPTION_KEY, 'base64');
function seal(c, id, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(c), iv);
  cipher.setAAD(Buffer.from('totp:1:' + id));
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}
export function openSecret(c, credential) {
  if (credential.keyVersion !== '1') invalid();
  const bytes = Buffer.from(credential.encryptedSecret, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key(c), bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from('totp:1:' + credential.userId));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
}
async function setup(ctx) {
  const v = decode(ctx, 'mfa');
  if (v.stage !== 'setup') denied();
  const user = await ctx.m.User.findOne(pending(v));
  if (!user) denied();
  const secret = generateSecret();
  const uri = generateURI({ issuer: ctx.c.MFA_ISSUER, label: user.normalizedEmail, secret });
  const qr = await QRCode.toDataURL(uri, { width: 280, margin: 4 });
  await ctx.m.MfaCredential.findOneAndUpdate(
    { userId: user._id, status: 'pending' },
    {
      $set: {
        encryptedSecret: seal(ctx.c, user.id, secret),
        keyVersion: '1',
        challengeDigest: digest(v.jti),
      },
    },
    { upsert: true },
  );
  return { qr };
}
async function finish(ctx, { code }, op) {
  const v = decode(ctx, 'mfa'),
    enrolling = op === 'confirm';
  if ((v.stage === 'setup') !== enrolling) denied();
  const { m, c } = ctx;
  try {
    const result = await transaction(ctx, async (t) => {
      const user = await m.User.findOneAndUpdate(
        pending(v),
        { $unset: { mfaNonce: 1 } },
        { session: t },
      );
      if (!user) denied();
      const filter = {
        userId: user._id,
        status: enrolling ? 'pending' : 'enabled',
        ...(enrolling ? { challengeDigest: digest(v.jti) } : {}),
      };
      const cred = await m.MfaCredential.findOne(filter).select('+encryptedSecret').session(t);
      if (!cred) invalid();
      let recoveryCodes;
      if (op === 'recovery') {
        const used = await m.RecoveryCode.updateOne(
          {
            userId: user._id,
            codeHash: keyed(c, 'recovery-code', user.id, code),
            consumedAt: null,
          },
          { $set: { consumedAt: new Date() } },
          { session: t },
        );
        if (!used.modifiedCount) invalid();
      } else {
        const verified = verifySync({
          secret: openSecret(c, cred),
          token: code,
          epochTolerance: 30,
        });
        if (!verified.valid || !Number.isSafeInteger(verified.timeStep)) invalid();
        const updated = await m.MfaCredential.updateOne(
          { ...filter, $or: [{ lastStep: null }, { lastStep: { $lt: verified.timeStep } }] },
          {
            $set: {
              lastStep: verified.timeStep,
              ...(enrolling ? { enabledAt: new Date(), status: 'enabled' } : {}),
            },
            $unset: { challengeDigest: 1 },
          },
          { session: t },
        );
        if (!updated.modifiedCount) invalid();
        if (enrolling) {
          recoveryCodes = Array.from({ length: 10 }, () => randomBytes(16).toString('hex'));
          await m.RecoveryCode.insertMany(
            recoveryCodes.map((value) => ({
              userId: user._id,
              codeHash: keyed(c, 'recovery-code', user.id, value),
            })),
            { session: t },
          );
        }
      }
      const pair = await issueSession(ctx, user, t);
      await audit(
        ctx,
        enrolling ? 'mfa.enrolled' : op === 'recovery' ? 'mfa.recovery.used' : 'mfa.verified',
        'User',
        user._id,
        t,
      );
      return { pair, recoveryCodes };
    });
    clearAuth(ctx);
    result.pair.send();
    return { signedIn: true, recoveryCodes: result.recoveryCodes };
  } catch (e) {
    await audit(ctx, 'mfa.failed', 'User', v.sub);
    throw e;
  }
}
async function replaceAuthenticator(ctx, { currentPassword, code }) {
  const { user, session } = ctx.actor,
    { m, c } = ctx;
  if (user.accountType !== 'platform' || !session.mfaVerifiedAt) denied();
  const account = await m.User.findById(user._id).select('+passwordHash');
  if (!(await bcrypt.compare(currentPassword, account.passwordHash)))
    fail(403, 'INVALID_CREDENTIALS', 'Check your password.');
  await transaction(ctx, async (t) => {
    const changed = await m.User.updateOne(
      { _id: user._id, status: 'active', authVersion: session.version },
      { $inc: { authVersion: 1 }, $unset: { mfaNonce: 1 } },
      { session: t },
    );
    if (!changed.modifiedCount) denied();
    const proof = await m.RecoveryCode.findOneAndUpdate(
      { userId: user._id, codeHash: keyed(c, 'recovery-code', user.id, code), consumedAt: null },
      { $set: { consumedAt: new Date() } },
      { session: t },
    );
    if (!proof) invalid();
    await m.RecoveryCode.updateMany(
      { userId: user._id, consumedAt: null },
      { $set: { consumedAt: new Date() } },
      { session: t },
    );
    await m.MfaCredential.deleteOne({ userId: user._id, status: 'enabled' }, { session: t });
    await revoke(ctx, { userId: user._id }, 'mfa_reset', t);
    await audit(ctx, 'mfa.reset', 'User', user._id, t);
  });
  clearAuth(ctx);
  await deliver(
    ctx,
    user.normalizedEmail,
    'security',
    'Authenticator replacement requested. All sessions and old recovery codes were revoked. Enroll again at the next sign-in.',
  );
  return { reset: true };
}
export function mfaRoutes(route) {
  route(
    'post',
    '/auth/admin/mfa/reset',
    z.strictObject({ currentPassword: password, code: z.string().regex(/^[a-f0-9]{32}$/) }),
    'user',
    replaceAuthenticator,
    'mfa',
  );
  route('post', '/auth/admin/mfa/setup', null, null, setup, 'mfa');
  for (const op of ['confirm', 'verify', 'recovery'])
    route(
      'post',
      '/auth/admin/mfa/' + op,
      z.strictObject({ code: op === 'recovery' ? z.string().regex(/^[a-f0-9]{32}$/) : otp }),
      null,
      (x, b) => finish(x, b, op),
      'mfa',
    );
}

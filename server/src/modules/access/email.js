import nodemailer from 'nodemailer';
import { randomInt } from 'node:crypto';
import { audit, until, keyed, random, digest, setCookie, invalid, fail, same } from './shared.js';
export function createTransport(c) {
  const s = c.smtp;
  if (!s) return null;
  return nodemailer.createTransport({
    host: s.SMTP_HOST,
    port: s.SMTP_PORT,
    secure: s.SMTP_SECURE === 'true',
    requireTLS: true,
    auth: { user: s.SMTP_USER, pass: s.SMTP_PASS },
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
const templates = {
  business: 'Activate your SUMITR business',
  staff: 'Join your SUMITR team',
  invitation: 'Verify your SUMITR email',
  recovery: 'Reset your SUMITR password',
  security: 'SUMITR security notice',
};
export async function deliver(ctx, to, kind, body) {
  if (!ctx.transport) return false;
  try {
    const result = await ctx.transport.sendMail({
      from: ctx.c.smtp?.MAIL_FROM || 'test@example.invalid',
      to,
      subject: templates[kind],
      text:
        body +
        '\n\nIf you did not expect this message, contact SUMITR support. Do not share your codes.',
    });
    return !!result.accepted?.length && !result.rejected?.length;
  } catch {
    return false;
  }
}
export async function issueOtp(ctx, flow) {
  const { c, m } = ctx;
  const { binding, purpose, to, ...refs } = flow;
  const code = randomInt(1000000).toString().padStart(6, '0');
  const recipientDigest = keyed(c, 'recipient', to);
  const codeDigest = keyed(c, binding, purpose, recipientDigest, code);
  const now = new Date();
  try {
    await m.OtpChallenge.findOneAndUpdate(
      { binding, nextSendAt: { $lte: now } },
      {
        $set: {
          binding,
          purpose,
          ...refs,
          recipientDigest,
          codeDigest,
          attempts: 0,
          sentAt: now,
          expiresAt: until(c.OTP_EXPIRES_IN_SECONDS),
          nextSendAt: until(c.OTP_RESEND_COOLDOWN_SECONDS),
          consumedAt: null,
        },
        $unset: { grantDigest: 1 },
      },
      { upsert: true },
    );
  } catch (e) {
    if (e.code === 11000) return 'cooldown';
    throw e;
  }
  async function send() {
    const delivered = await deliver(
      ctx,
      to,
      purpose,
      `Your SUMITR verification code is ${code}. It expires in ${c.OTP_EXPIRES_IN_SECONDS} seconds.`,
    );
    if (!delivered) {
      await m.OtpChallenge.updateOne(
        { binding, codeDigest },
        { $set: { consumedAt: new Date(), expiresAt: new Date() } },
      );
      await audit(ctx, 'email.failed', 'OtpChallenge', undefined);
    }
    return delivered ? 'accepted' : 'unavailable';
  }
  // Do not reveal account existence by waiting for SMTP in password recovery.
  if (purpose === 'recovery') {
    void send().catch(() => ctx.reportFailure?.('email.recovery_failed'));
    return 'requested';
  }
  return send();
}
export async function verifyOtp(ctx, { binding, purpose, to, code }) {
  const { c, m } = ctx;
  const recipientDigest = keyed(c, 'recipient', to);
  const filter = {
    binding,
    purpose,
    recipientDigest,
    consumedAt: null,
    attempts: { $lt: c.OTP_MAX_ATTEMPTS },
    expiresAt: { $gt: new Date() },
  };
  const challenge = await m.OtpChallenge.findOneAndUpdate(
    filter,
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  ).select('+codeDigest');
  if (!challenge || !same(challenge.codeDigest, keyed(c, binding, purpose, recipientDigest, code)))
    invalid();
  const grant = random(),
    life = c.PASSWORD_RESET_EXPIRES_IN_MINUTES * 60;
  const result = await m.OtpChallenge.updateOne(
    {
      _id: challenge._id,
      consumedAt: null,
      codeDigest: challenge.codeDigest,
      sentAt: challenge.sentAt,
      expiresAt: { $gt: new Date() },
    },
    { $set: { consumedAt: new Date(), grantDigest: digest(grant), expiresAt: until(life) } },
  );
  if (!result.modifiedCount) invalid();
  setCookie(ctx, 'grant', grant, life);
  return { verified: true };
}
export async function consumeGrant(ctx, purpose, t, filter = {}) {
  if (!ctx.jar.grant) invalid();
  const proof = await ctx.m.OtpChallenge.findOneAndUpdate(
    {
      purpose,
      grantDigest: digest(ctx.jar.grant),
      consumedAt: { $ne: null },
      expiresAt: { $gt: new Date() },
      ...filter,
    },
    { $unset: { grantDigest: 1 } },
    { session: t },
  );
  if (!proof) invalid();
  return proof;
}
export function requireDelivery(outcome) {
  if (outcome === 'cooldown') fail(429, 'COOLDOWN', 'Please wait before requesting another code.');
  if (outcome !== 'accepted')
    fail(503, 'EMAIL_UNAVAILABLE', 'Email delivery is unavailable. Try again later.');
  return { delivery: outcome };
}

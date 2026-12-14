import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { ApiError } from '../../utils/ApiError.js';
export const hex = z.string().regex(/^[a-f0-9]{24}$/);
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const mobile = z
  .string()
  .trim()
  .max(24)
  .transform((v) => v.replace(/[ -]/g, ''))
  .pipe(z.string().regex(/^(?:\+91|91|0)?[6-9]\d{9}$/))
  .transform((v) => '+91' + v.slice(-10));
export const text = (max = 120, min = 2) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\p{Cc}]+$/u);
export const password = z
  .string()
  .min(12)
  .max(72)
  .refine((v) => [...v].length >= 12 && Buffer.byteLength(v, 'utf8') <= 72 && !v.includes('\0'));
export const pair = { password, confirmPassword: password };
export const matches = (v) => v.password === v.confirmPassword;
export const otp = z.string().regex(/^\d{6}$/);
export const random = () => randomBytes(32).toString('base64url');
export const digest = (s) => createHash('sha256').update(s).digest('hex');
export const keyed = (c, ...parts) =>
  createHmac('sha256', c.OTP_SECRET).update(JSON.stringify(parts)).digest('hex');
export const same = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const until = (seconds) => new Date(Date.now() + seconds * 1000);
export const fail = (status = 403, code = 'FORBIDDEN', message = 'Access denied') => {
  throw new ApiError(status, code, message);
};
export const invalid = () =>
  fail(400, 'INVALID_CHALLENGE', 'This code or invitation is invalid or expired.');
export const denied = () =>
  fail(401, 'UNAUTHENTICATED', 'Unable to sign in. Check your details or sign in again.');
export const conflict = () =>
  fail(409, 'CONFLICT', 'The request conflicts with an existing record or its current status.');
export const missing = () => fail(404, 'NOT_FOUND', 'Record unavailable.');
export const hash = (c, value) => bcrypt.hash(password.parse(value), c.BCRYPT_ROUNDS);
export const insert = async (Model, data, session) => (await Model.create([data], { session }))[0];
export function audit(
  ctx,
  action,
  targetType,
  targetId,
  session,
  businessId = ctx.actor?.session?.businessId,
  metadata,
) {
  const user = ctx.actor?.user;
  return insert(
    ctx.m.AuditLog,
    {
      actorId: user?._id,
      scope: user?.accountType || ctx.scope || 'public',
      businessId,
      action,
      targetType,
      targetId,
      requestId: ctx.requestId,
      metadata,
    },
    session,
  );
}
export const transaction = (ctx, fn) =>
  ctx.connection.transaction(fn, {
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' },
  });
export const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
export const activeInvite = () => ({
  revokedAt: null,
  consumedAt: null,
  expiresAt: { $gt: new Date() },
});
export const idOf = (doc) => doc._id.toString();
export const parse = (schema, value) => {
  const result = schema.safeParse(value);
  if (!result.success) fail(422, 'VALIDATION_ERROR', 'Check all required fields and formats.');
  return result.data;
};
export const setCookie = (ctx, name, value, seconds) => ctx.cookies.push({ name, value, seconds });
export const clearAuth = (ctx) =>
  ['access', 'refresh', 'mfa', 'grant'].forEach((k) => setCookie(ctx, k, '', 0));

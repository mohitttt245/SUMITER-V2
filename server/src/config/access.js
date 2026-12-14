import { z } from 'zod';
const strength = z
  .string()
  .min(32)
  .refine((v) => new Set(v).size >= 12 && !/change.?me|placeholder|your.secret/i.test(v));
const duration = (fallback, max) =>
  z
    .string()
    .regex(/^[1-9]\d{0,6}[smhd]$/)
    .default(fallback)
    .transform((v) => Number(v.slice(0, -1)) * { s: 1, m: 60, h: 3600, d: 86400 }[v.at(-1)])
    .pipe(z.number().int().min(30).max(max));
const integer = (min, max, value) => z.coerce.number().int().min(min).max(max).default(value);
const key = z
  .string()
  .regex(/^[A-Za-z0-9+/]{43}=$/)
  .refine(
    (v) =>
      Buffer.from(v, 'base64').toString('base64') === v &&
      new Set(Buffer.from(v, 'base64')).size >= 12,
  );
const schema = z.object({
  JWT_SECRET: strength,
  JWT_REFRESH_SECRET: strength,
  OTP_SECRET: strength,
  MFA_CHALLENGE_SECRET: strength,
  MFA_ENCRYPTION_KEY: key,
  JWT_ACCESS_EXPIRES_IN: duration('15m', 3600),
  JWT_REFRESH_EXPIRES_IN: duration('7d', 2592000),
  JWT_ISSUER: z.string().min(1).default('sumitr'),
  JWT_AUDIENCE: z.string().min(1).default('sumitr-web'),
  BCRYPT_ROUNDS: integer(12, 15, 12),
  OTP_EXPIRES_IN_SECONDS: integer(60, 600, 300),
  OTP_MAX_ATTEMPTS: integer(1, 10, 5),
  OTP_RESEND_COOLDOWN_SECONDS: integer(30, 300, 60),
  INVITATION_EXPIRES_IN_HOURS: integer(1, 168, 48),
  PASSWORD_RESET_EXPIRES_IN_MINUTES: integer(1, 30, 15),
  DEFAULT_BUSINESS_STAFF_LIMIT: integer(0, 10000, 5),
  MFA_ISSUER: z.string().min(1).default('SUMITR'),
  MFA_CHALLENGE_EXPIRES_IN_MINUTES: integer(1, 10, 5),
  APP_PUBLIC_URL: z.url(),
});
const mail = z.object({
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: integer(1, 65535, 587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  MAIL_FROM: z.email(),
});
export function accessConfig(raw, env) {
  const names = [
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'OTP_SECRET',
    'MFA_CHALLENGE_SECRET',
    'MFA_ENCRYPTION_KEY',
  ];
  if (env.NODE_ENV === 'development' && names.every((k) => !raw[k])) return null;
  const result = schema.safeParse({ ...raw, APP_PUBLIC_URL: raw.APP_PUBLIC_URL || env.CLIENT_URL });
  const bad = () => {
    throw Error('Invalid configuration fields: access secrets, expiry or origin');
  };
  if (!result.success || new Set(names.map((k) => raw[k])).size !== names.length) bad();
  const config = result.data;
  const url = new URL(config.APP_PUBLIC_URL);
  const secure = env.NODE_ENV === 'production';
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.origin !== env.CLIENT_URL ||
    ![url.origin, url.origin + '/'].includes(config.APP_PUBLIC_URL) ||
    (secure && url.protocol !== 'https:') ||
    config.JWT_ACCESS_EXPIRES_IN >= config.JWT_REFRESH_EXPIRES_IN
  )
    bad();
  let smtp = null;
  if (['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'].some((k) => raw[k])) {
    const parsed = mail.safeParse(raw);
    if (!parsed.success) throw Error('Invalid configuration fields: SMTP');
    smtp = parsed.data;
  }
  return { ...config, APP_PUBLIC_URL: url.origin, smtp, secure };
}

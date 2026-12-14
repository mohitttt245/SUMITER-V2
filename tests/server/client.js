import { randomBytes } from 'node:crypto';
import request from 'supertest';
import nodemailer from 'nodemailer';
import { accessConfig } from '../../server/src/config/access.js';
import { createApp } from '../../server/src/app.js';
const secret = () => randomBytes(32).toString('base64');
export const origin = 'http://localhost:5173';
export const pw = 'Test phrase 27!';
export const pair = { password: pw, confirmPassword: pw };
export const keys = () => ({
  JWT_SECRET: secret(),
  JWT_REFRESH_SECRET: secret(),
  OTP_SECRET: secret(),
  MFA_CHALLENGE_SECRET: secret(),
  MFA_ENCRYPTION_KEY: secret(),
});
export const config = () => ({
  ...accessConfig(keys(), { CLIENT_URL: origin, NODE_ENV: 'test' }),
  BCRYPT_ROUNDS: 4,
});
export function client(fixture, c = config()) {
  const out = [],
    logs = [];
  const transport = nodemailer.createTransport({
    name: 'isolated',
    version: '1',
    send(mail, done) {
      out.push(mail.data);
      done(null, { accepted: [mail.data.to] });
    },
  });
  const deps = {
    connection: fixture.connection,
    m: fixture.models,
    c,
    ready: () => true,
    transport,
  };
  const app = createApp({
    isReady: () => true,
    clientUrl: origin,
    logger: (...args) => logs.push(args),
    requestLimit: 500,
    access: deps,
  });
  const http = request(app);
  const jar = {};
  let csrf;
  const call = async (path, body, method = body ? 'post' : 'get', extra = {}) => {
    if (!csrf && method !== 'get') csrf = (await call('/auth/csrf')).body.data.token;
    let q = http[method]('/api/v1' + path)
      .set('Origin', origin)
      .set(
        'Cookie',
        Object.entries(jar)
          .map(([k, v]) => k + '=' + v)
          .join('; '),
      );
    if (csrf) q = q.set('X-CSRF-Token', csrf);
    const res = await q.set(extra).send(body);
    for (const entry of res.headers['set-cookie'] || []) {
      const [k, v] = entry.split(';')[0].split('=');
      if (v) jar[k] = v;
      else delete jar[k];
    }
    return res;
  };
  return { c, jar, out, logs, http, call, deps };
}

import { Router } from 'express';
import { paging } from './directory.js';
import { z } from 'zod';
import cookieParser from 'cookie-parser';
import { challenge, mfaRoutes } from './mfa.js';
import { authorize } from './permissions.js';
import { businessRoutes } from './business.js';
import { onboardingRoutes } from './onboarding.js';
import { rateLimit } from 'express-rate-limit';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  random,
  keyed,
  same,
  fail,
  parse,
  hex,
  email,
  mobile,
  password,
  pair,
  matches,
  otp,
  conflict,
} from './shared.js';
import {
  login,
  refresh,
  authenticate,
  logout,
  listSessions,
  me,
  recovery,
  changePassword,
  switchBusiness,
} from './sessions.js';
const empty = z.strictObject({});
const limits = { login: 15, otp: 10, verify: 20, refresh: 50, activate: 10, mfa: 15, public: 12 };
export function accessRoutes(deps) {
  const router = Router(),
    { c } = deps;
  const prefix = c.secure ? '__Host-sumitr_' : 'sumitr_';
  const cookie = (res, name, value, seconds) => {
    const options = { httpOnly: true, secure: c.secure, sameSite: 'strict', path: '/' };
    if (!seconds) res.clearCookie(prefix + name, options);
    else res.cookie(prefix + name, value, { ...options, maxAge: seconds * 1000 });
  };
  router.use(cookieParser());
  const sign = (value) => keyed(c, 'csrf', value);
  router.get('/auth/csrf', (req, res) => {
    const current = req.cookies[prefix + 'csrf'];
    const nonce = current?.split('.')[0];
    const token = nonce && same(current, nonce + '.' + sign(nonce)) ? nonce : random();
    cookie(res, 'csrf', token + '.' + sign(token), 86400);
    sendSuccess(res, 'Request protection', { token });
  });
  const gates = Object.fromEntries(
    Object.entries(limits).map(([key, limit]) => [
      key,
      rateLimit({
        limit,
        windowMs: 60000,
        legacyHeaders: false,
        standardHeaders: 'draft-8',
        handler: (_req, _res, next) =>
          next(new ApiError(429, 'RATE_LIMITED', 'Please wait and try again.')),
      }),
    ]),
  );
  const route = (method, path, schema, guard, handler, limit, created = false) => {
    router[method](path, ...(limit ? [gates[limit]] : []), async (req, res) => {
      const read = method === 'get';
      if (!read) {
        const value = req.get('X-CSRF-Token');
        if (
          req.get('origin') !== c.APP_PUBLIC_URL ||
          !value ||
          !same(req.cookies[prefix + 'csrf'], value + '.' + sign(value))
        )
          fail(403, 'CSRF', 'Refresh this page and try again.');
      }
      if (!deps.ready()) fail(503, 'ACCESS_UNAVAILABLE', 'Account services are unavailable.');
      if (
        req.get('x-business-id') ||
        req.get('businessid') ||
        Object.keys(req.params).some((k) => k !== 'id')
      )
        fail();
      const ctx = {
        ...deps,
        challenge,
        jar: Object.fromEntries(
          ['access', 'refresh', 'mfa', 'grant'].map((k) => [k, req.cookies[prefix + k]]),
        ),
        device: /Mobile|Android/i.test(req.get('user-agent') || '') ? 'Mobile' : 'Browser',
        requestId: res.locals.requestId,
        cookies: [],
        permissions: [],
      };
      try {
        if (guard || (ctx.jar.access && path === '/invitations/activate')) {
          await authenticate(ctx);
          authorize(ctx, guard);
        }
        if (req.params.id) ctx.id = parse(hex, req.params.id);
        if (!read) parse(empty, req.query);
        else if (req.body) parse(empty, req.body);
        const input = parse(schema || empty, read ? req.query : (req.body ?? {}));
        const data = await handler(ctx, input);
        if (created) res.status(201);
        sendCookies();
        sendSuccess(res, 'OK', data);
      } catch (e) {
        if (e.status === 401) sendCookies();
        if (e.code === 11000) conflict();
        throw e;
      }
      function sendCookies() {
        for (const v of ctx.cookies) cookie(res, v.name, v.value, v.seconds);
      }
    });
  };
  const post = (...args) => route('post', ...args);
  post(
    '/auth/dealer/login',
    z.strictObject({ mobile, password, membershipId: hex.optional() }),
    null,
    (x, b) => login(x, b, 'dealer'),
    'login',
  );
  post(
    '/auth/admin/login',
    z.strictObject({ email, password }),
    null,
    (x, b) => login(x, b, 'platform'),
    'login',
  );
  post('/auth/refresh', null, null, refresh, 'refresh');
  post('/auth/logout', null, 'user', (x) => logout(x));
  post('/auth/logout-all', null, 'user', (x) => logout(x, true));
  post('/auth/switch', z.strictObject({ membershipId: hex }), 'user', switchBusiness);
  route('get', '/auth/me', null, 'user', me);
  route('get', '/auth/sessions', z.strictObject(paging), 'user', listSessions);
  route('delete', '/auth/sessions/:id', null, 'user', (x) => logout(x, false, x.id));
  post(
    '/auth/password/change',
    z.strictObject({ currentPassword: password, ...pair }).refine(matches),
    'user',
    changePassword,
    'login',
  );
  post('/auth/password/forgot', z.strictObject({ mobile }), null, recovery, 'otp');
  post(
    '/auth/password/verify',
    z.strictObject({ mobile, code: otp }),
    null,
    (x, b) => recovery(x, b, true),
    'verify',
  );
  post(
    '/auth/password/reset',
    z.strictObject(pair).refine(matches),
    null,
    (x, b) => changePassword(x, b, true),
    'activate',
  );
  onboardingRoutes(route);
  mfaRoutes(route);
  businessRoutes(route);
  return router;
}

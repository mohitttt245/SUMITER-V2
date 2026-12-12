import { randomUUID } from 'node:crypto';

export function requestId(_req, res, next) {
  res.locals.requestId = randomUUID();
  res.set('X-Request-Id', res.locals.requestId);
  res.set('Cache-Control', 'no-store');
  next();
}

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { statusRoutes } from './modules/status/status.routes.js';
import { ApiError } from './utils/ApiError.js';
import { log } from './utils/logger.js';
import { accessRoutes } from './modules/access/routes.js';

export function createApp({ clientUrl, isReady, logger = log, requestLimit = 120, access }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId, requestLogger(logger), helmet());
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: requestLimit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests')),
    }),
  );
  app.use(
    cors({
      origin(origin, done) {
        if (!origin || origin === clientUrl) return done(null, true);
        done(new ApiError(403, 'ORIGIN_FORBIDDEN', 'Origin is not allowed'));
      },
      methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
      exposedHeaders: ['X-Request-Id'],
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use('/api/v1', statusRoutes(isReady));
  if (access) app.use('/api/v1', accessRoutes(access));
  else
    app.use(
      [
        '/api/v1/auth',
        '/api/v1/admin',
        '/api/v1/business',
        '/api/v1/invitations',
        '/api/v1/access-requests',
      ],
      (_req, _res, next) =>
        next(new ApiError(503, 'ACCESS_UNAVAILABLE', 'Account services are unavailable.')),
    );
  app.use(notFound, errorHandler);
  return app;
}

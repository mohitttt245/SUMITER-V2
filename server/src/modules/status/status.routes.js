import { Router } from 'express';
import { getHealth, getReadiness } from './status.controller.js';

export function statusRoutes(isReady) {
  const router = Router();
  router.get('/health', getHealth);
  router.get('/ready', getReadiness(isReady));
  return router;
}

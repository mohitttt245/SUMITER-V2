import mongoose from 'mongoose';
import { accessConfig } from '../../config/access.js';
import { createTransport } from './email.js';
import { createModels, ensureIndexes, verifyScope } from './models.js';
import { log } from '../../utils/logger.js';
export function setupAccess(env) {
  const c = accessConfig(process.env, env);
  if (!c) {
    log('access.unconfigured');
    return null;
  }
  const connection = mongoose.connection,
    m = createModels(connection);
  let generation = 0,
    ready = false;
  connection.on('disconnected', () => {
    generation++;
    ready = false;
  });
  connection.on('connected', async () => {
    const current = ++generation;
    ready = false;
    try {
      if (!(await verifyScope(connection.db, env))) {
        log('access.scope_denied');
        return;
      }
      await ensureIndexes(m);
      if (current === generation) {
        ready = true;
        log('access.ready');
      }
    } catch {
      log('access.initialization_failed');
    }
  });
  return {
    connection,
    m,
    c,
    reportFailure: log,
    transport: createTransport(c),
    ready: () => ready && connection.readyState === 1,
  };
}

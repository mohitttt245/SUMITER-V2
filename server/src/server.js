import { createServer } from 'node:http';
import { createApp } from './app.js';
import { createDatabase } from './config/database.js';
import { parseEnv } from './config/env.js';
import { log } from './utils/logger.js';
import { setupAccess } from './modules/access/runtime.js';

function start(env) {
  const db = createDatabase(env);
  const server = createServer(
    createApp({ clientUrl: env.CLIENT_URL, isReady: db.isReady, access: setupAccess(env) }),
  );
  let shuttingDown = false;

  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    log('shutdown.started');
    const deadline = setTimeout(() => process.exit(1), 12000);
    deadline.unref();
    try {
      if (server.listening) await new Promise((resolve) => server.close(resolve));
      await db.close();
      log('shutdown.complete');
    } catch {
      process.exitCode = 1;
      log('shutdown.failed');
    }
  }

  function fail() {
    process.exitCode = 1;
    log('startup.failed');
    void shutdown();
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  server.on('error', fail);
  server.listen(env.PORT, env.NODE_ENV === 'production' ? undefined : '127.0.0.1', () => {
    log('http.listening', { port: env.PORT });
    if (!env.MONGODB_URI) log('database.unconfigured');
    else db.connect().catch(fail);
  });
}

try {
  start(parseEnv(process.env));
} catch (error) {
  // Only the validator's field names are safe to include.
  const message = error.message.startsWith('Invalid configuration fields:')
    ? error.message
    : 'Startup failed';
  log('startup.failed', { message });
  process.exitCode = 1;
}

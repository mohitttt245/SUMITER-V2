import mongoose from 'mongoose';
import { log } from '../utils/logger.js';

export function createDatabase(env, connection = mongoose.connection, logger = log) {
  let retry;
  let stopped = false;
  let pending;

  connection.on('connected', () => logger('database.connected'));
  connection.on('error', () => logger('database.error'));
  connection.on('disconnected', () => logger('database.disconnected'));

  async function connect() {
    if (stopped || !env.MONGODB_URI) return;
    if (env.NODE_ENV === 'test' || process.env.NODE_ENV === 'test' || process.env.VITEST) {
      throw new Error('Database connections are disabled during automated tests');
    }
    // Mongoose handles reconnects after the first successful open.
    pending = connection.openUri(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      autoIndex: false,
      autoCreate: false,
    });
    try {
      await pending;
    } catch {
      if (!stopped) {
        logger('database.connection_failed');
        retry = setTimeout(connect, 10000);
        retry.unref();
      }
    }
  }

  return {
    connect,
    isReady: () => !stopped && connection.readyState === 1,
    async close() {
      stopped = true;
      clearTimeout(retry);
      await pending?.catch(() => {});
      await connection.close();
    },
  };
}

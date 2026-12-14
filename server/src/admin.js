import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { parseEnv } from './config/env.js';
import { accessConfig } from './config/access.js';
import { promptBootstrap } from './modules/access/adminPrompt.js';
import { createModels, ensureIndexes, verifyScope } from './modules/access/models.js';

async function run() {
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    process.argv.length !== 2 ||
    process.env.VITEST
  )
    throw Error();
  const env = parseEnv(process.env),
    c = accessConfig(process.env, env);
  if (!c || !env.MONGODB_URI || env.NODE_ENV === 'test') throw Error();
  const connection = mongoose.connection;
  await connection.openUri(env.MONGODB_URI, {
    autoIndex: false,
    autoCreate: false,
    serverSelectionTimeoutMS: 6000,
  });
  if (!(await verifyScope(connection.db, env))) throw Error();
  const m = createModels(connection);
  await ensureIndexes(m);
  await promptBootstrap(
    { m, c, connection, requestId: randomUUID() },
    process.stdin,
    process.stdout,
  );
  console.log('Super Admin created. Enroll an authenticator at sign-in.');
}
try {
  await run();
} catch {
  console.error(
    'Bootstrap failed. Check the interactive terminal, configuration, database scope, existing admin and input.',
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

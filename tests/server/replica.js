import { randomUUID, randomBytes } from 'node:crypto';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { createModels, ensureIndexes } from '../../server/src/modules/access/models.js';

export async function startReplica() {
  if (
    !process.env.VITEST ||
    process.env.NODE_ENV !== 'test' ||
    process.env.MONGODB_URI ||
    Object.keys(process.env).some((k) => k.startsWith('MONGOMS_'))
  )
    throw Error('Unsafe test environment');
  const seed = randomUUID().replaceAll('-', '').slice(0, 12);
  const name = 'rs_' + seed,
    db = 'sumitr_test_' + seed;
  const user = randomUUID(),
    pass = randomUUID();
  const auth = {
    enable: true,
    customRootName: randomUUID(),
    customRootPwd: randomUUID(),
    keyfileContent: randomBytes(48).toString('base64'),
    extraUsers: [
      { createUser: user, pwd: pass, database: 'admin', roles: [{ role: 'readWrite', db }] },
    ],
  };
  const replica = await MongoMemoryReplSet.create({
    replSet: { name, auth, count: 1, ip: '127.0.0.1', storageEngine: 'wiredTiger' },
    binary: {
      version: '8.3.16',
      checkMD5: true,
      downloadDir: path.resolve('node_modules/.cache/sumitr-mongo'),
    },
  });
  const connection = mongoose.createConnection();
  const close = async () => {
    try {
      await connection.close();
    } finally {
      await replica.stop();
    }
  };
  try {
    const port = replica.servers[0].instanceInfo.port;
    const url = new URL(replica.getUri(db));
    if (
      url.hostname !== '127.0.0.1' ||
      url.port !== String(port) ||
      url.pathname !== '/' + db ||
      url.searchParams.get('replicaSet') !== name
    )
      throw Error('Unsafe test URI');
    await connection.openUri(url.href, {
      user,
      pass,
      authSource: 'admin',
      autoIndex: false,
      autoCreate: false,
      directConnection: true,
      serverSelectionTimeoutMS: 6000,
    });
    const hello = await connection.db.command({ hello: 1 });
    if (
      connection.name !== db ||
      hello.setName !== name ||
      hello.me !== '127.0.0.1:' + port ||
      hello.hosts.length !== 1
    )
      throw Error('Unexpected test server');
    const models = createModels(connection);
    await ensureIndexes(models);
    return { connection, models, close };
  } catch (e) {
    await close();
    throw e;
  }
}

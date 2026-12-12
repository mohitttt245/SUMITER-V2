import { EventEmitter } from 'node:events';
import { describe, it, expect, vi } from 'vitest';
import { parseEnv } from '../../server/src/config/env.js';
import { createDatabase } from '../../server/src/config/database.js';

describe('runtime configuration', () => {
  it('supports a development status page without optional integration keys', () => {
    expect(parseEnv({})).toEqual({
      NODE_ENV: 'development',
      CLIENT_URL: 'http://localhost:5173',
      PORT: 5000,
      MONGODB_URI: '',
    });
  });

  it('validates a URI syntactically and strips unused secrets', () => {
    const input = {
      MONGODB_URI: 'mongodb+srv://dev.example.invalid/sumitr_dev',
      PORT: '5050',
      SMTP_PASS: 'unused',
    };
    const env = parseEnv(input);
    expect(env.PORT).toBe(5050);
    expect(env.MONGODB_URI).toBe(input.MONGODB_URI);
    expect(env).not.toHaveProperty('SMTP_PASS');
  });

  it.each([
    ['PORT', '-1'],
    ['PORT', '65536'],
    ['PORT', '1.5'],
    ['NODE_ENV', 'other'],
    ['CLIENT_URL', '*'],
    ['CLIENT_URL', 'https://example.org/app'],
    ['CLIENT_URL', 'ftp://example.org'],
    ['MONGODB_URI', 'mongodb://'],
    ['MONGODB_URI', 'private-value'],
  ])('rejects an invalid %s, reporting field names only', (field, value) => {
    expect(() => parseEnv({ [field]: value })).toThrow(
      new Error('Invalid configuration fields: ' + field),
    );
  });

  it('requires an explicit production URI and rejects test URIs in phase one', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(/MONGODB_URI/);
    expect(() =>
      parseEnv({ NODE_ENV: 'test', MONGODB_URI: 'mongodb://example.invalid/test' }),
    ).toThrow(/MONGODB_URI/);
    expect(process.env.MONGODB_URI).toBe('');
    expect(process.env.NODE_ENV).toBe('test');
  });

  it('prevents test connections even if an explicit development config is supplied', async () => {
    const connection = Object.assign(new EventEmitter(), {
      openUri: vi.fn(),
      close: vi.fn(),
      readyState: 0,
    });
    const database = createDatabase(
      { NODE_ENV: 'development', MONGODB_URI: 'mongodb://example.invalid/test' },
      connection,
      vi.fn(),
    );
    await expect(database.connect()).rejects.toThrow(/disabled/);
    expect(connection.openUri).not.toHaveBeenCalled();
    expect(database.isReady()).toBe(false);
    connection.readyState = 1;
    expect(database.isReady()).toBe(true);
    await database.close();
    expect(connection.close).toHaveBeenCalledOnce();
    expect(database.isReady()).toBe(false);
  });
});

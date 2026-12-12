import { z } from 'zod';
import mongoose from 'mongoose';

const mongoUri = z
  .string()
  .trim()
  .default('')
  .refine((uri) => {
    if (!uri) return true;
    try {
      // Parse the driver's URI syntax without opening a socket.
      new mongoose.mongo.MongoClient(uri);
      return true;
    } catch {
      return false;
    }
  });

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z
      .url({ protocol: /^https?$/ })
      .default('http://localhost:5173')
      .refine((value) => {
        const url = URL.parse(value);
        return url && (value === url.origin || value === url.origin + '/');
      })
      .transform((value) => new URL(value).origin),
    MONGODB_URI: mongoUri,
  })
  .refine((env) => env.NODE_ENV !== 'production' || Boolean(env.MONGODB_URI), {
    path: ['MONGODB_URI'],
  })
  .refine((env) => env.NODE_ENV !== 'test' || !env.MONGODB_URI, { path: ['MONGODB_URI'] });

export function parseEnv(input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields = new Set(result.error.issues.map((issue) => issue.path[0]));
    throw new Error('Invalid configuration fields: ' + [...fields].join(', '));
  }
  return result.data;
}

import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  envDir: false,
  test: {
    include: ['tests/**/*.test.{js,jsx}'],
    env: { NODE_ENV: 'test', MONGODB_URI: '', VITE_API_URL: '/api/v1' },
    restoreMocks: true,
  },
});

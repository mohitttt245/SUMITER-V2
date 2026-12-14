// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
const http = vi.hoisted(() => ({ request: vi.fn(), get: vi.fn() }));
vi.mock('axios', () => ({ default: { create: () => http } }));
import { call, clearClient } from '../../client/src/features/access/transport.js';
const denied = { response: { status: 401, data: { code: 'UNAUTHENTICATED' } } };
it('shares one refresh between concurrent failures and retries each request once', async () => {
  let count = 0;
  http.get.mockResolvedValue({ data: { data: { token: 'nonce' } } });
  http.request.mockImplementation(async ({ url }) => {
    if (url === '/auth/refresh') return { data: { data: {} } };
    if (++count <= 2) throw denied;
    return { data: { data: { ok: true } } };
  });
  const data = await Promise.all([call('/auth/me'), call('/business/profile')]);
  expect(data.every((v) => v.ok)).toBe(true);
  expect(http.request.mock.calls.filter(([v]) => v.url === '/auth/refresh')).toHaveLength(1);
  expect(http.get).toHaveBeenCalledOnce();
});
it('does not retry failed login or loop on a failed refresh', async () => {
  clearClient();
  http.request.mockClear().mockRejectedValue(denied);
  await expect(call('/auth/admin/login', {})).rejects.toMatchObject({ status: 401 });
  expect(http.request).toHaveBeenCalledOnce();
  await expect(call('/auth/me')).rejects.toMatchObject({ status: 401 });
  expect(http.request).toHaveBeenCalledTimes(3);
});

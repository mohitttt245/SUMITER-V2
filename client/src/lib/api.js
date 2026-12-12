import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 6000,
});

export function normalizeApiError(error) {
  const { status, data } = error.response ?? {};
  const timeout = error.code === 'ECONNABORTED';
  const message = timeout
    ? 'The request timed out.'
    : status
      ? 'The request failed.'
      : 'Unable to reach the API.';
  return Object.assign(new Error(message), {
    status: status ?? 0,
    code: data?.code ?? (timeout ? 'TIMEOUT' : 'NETWORK_ERROR'),
    requestId: data?.requestId,
  });
}

api.interceptors.response.use(
  (response) => response.data,
  (error) => Promise.reject(axios.isCancel(error) ? error : normalizeApiError(error)),
);

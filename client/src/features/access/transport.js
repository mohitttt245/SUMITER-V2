import axios from 'axios';
// Keep account requests on the origin that served the app. All credentials stay in cookies.
const http = axios.create({ baseURL: '/api/v1', withCredentials: true, timeout: 25000 });
const messages = {
  INVALID_CREDENTIALS: 'Check your current password.',
  ACCESS_UNAVAILABLE: 'Account services are unavailable. Check with your SUMITR administrator.',
  CSRF: 'Your form expired. Try again.',
  UNAUTHENTICATED: 'Check your sign-in details or sign in again.',
  INVALID_CHALLENGE: 'This code or invitation is invalid or expired.',
  FORBIDDEN: 'You do not have access to this action.',
  VALIDATION_ERROR: 'Check all required fields and formats.',
  NOT_FOUND: 'This record is unavailable.',
  CONFLICT: 'This record already exists or its status has changed.',
  RATE_LIMITED: 'Too many attempts. Wait a minute and try again.',
  COOLDOWN: 'Please wait before requesting another code.',
  EMAIL_UNAVAILABLE: 'We couldn’t send the email. Try again later.',
  STAFF_LIMIT: 'No staff seats are available.',
};
let csrf,
  renewal,
  generation = 0;
export const clearClient = () => {
  csrf = undefined;
  generation++;
};
async function submit(method, url, data) {
  const options = { method, url, data };
  if (method !== 'get') {
    csrf ??= http
      .get('/auth/csrf')
      .then((r) => r.data.data.token)
      .catch((e) => {
        csrf = undefined;
        throw e;
      });
    options.headers = { 'X-CSRF-Token': await csrf };
  }
  return (await http.request(options)).data.data;
}
function expired() {
  clearClient();
  window.dispatchEvent(new Event('sumitr-expired'));
}
export async function call(path, body, method = body ? 'post' : 'get') {
  const epoch = generation;
  try {
    try {
      return await submit(method, path, body);
    } catch (e) {
      if (e.response?.data?.code === 'CSRF') {
        csrf = undefined;
        throw e;
      }
      if (
        e.response?.status !== 401 ||
        !/^\/(?:business\/|admin\/|auth\/(?:me|sessions|logout|switch|password\/change|admin\/mfa\/reset))/.test(
          path,
        )
      )
        throw e;
      if (epoch === generation) {
        renewal ??= submit('post', '/auth/refresh', {})
          .then(() => {
            generation++;
          })
          .catch((err) => {
            expired();
            throw err;
          })
          .finally(() => {
            renewal = null;
          });
        await renewal;
      }
      try {
        return await submit(method, path, body);
      } catch (retry) {
        if (retry.response?.status === 401) expired();
        throw retry;
      }
    }
  } catch (e) {
    const code = e.response?.data?.code;
    throw Object.assign(new Error(messages[code] || 'The request failed. Try again shortly.'), {
      code,
      status: e.response?.status,
    });
  }
}

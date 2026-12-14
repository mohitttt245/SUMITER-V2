// @vitest-environment jsdom
import { afterEach, vi, it, expect } from 'vitest';
import { cleanup, screen, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../client/src/App.jsx';
import { AuthProvider } from '../../client/src/features/access/auth.jsx';
import { call } from '../../client/src/features/access/transport.js';
import { Form, Passwords } from '../../client/src/features/access/forms.jsx';
vi.mock('../../client/src/features/access/transport.js', () => ({
  call: vi.fn(),
  clearClient: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const user = {
  id: 'one',
  sessionId: 'current',
  fullName: 'Dealer One',
  scope: 'dealer',
  business: { name: 'Business A' },
  role: 'sales_staff',
  permissions: ['business.profile.read'],
  workspaces: [],
};
function visit(path, account = null) {
  call.mockImplementation(async (url) => {
    if (url === '/auth/me') {
      if (!account) throw Error('Signed out');
      return account;
    }
    return {};
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}
it.each([
  ['/app/profile', 'Welcome back'],
  ['/admin/home', 'Admin sign in'],
  ['/login/admin/mfa', 'Admin sign in'],
])('protects %s when signed out', async (path, title) => {
  visit(path);
  expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
  expect(call).toHaveBeenCalledWith('/auth/me');
});
it('restores the session and withholds unauthorized navigation', async () => {
  visit('/app/home', user);
  expect(await screen.findByRole('heading', { name: 'Business A' })).toBeTruthy();
  expect(screen.queryByText('Team')).toBeNull();
  expect(screen.getAllByText('Profile').length).toBeGreaterThan(0);
});
it.each(['/admin/home', '/app/staff'])(
  'denies unauthorized direct navigation to %s',
  async (path) => {
    visit(path, user);
    expect(await screen.findByText(/403 · Access denied/)).toBeTruthy();
  },
);
it('blocks platform identities from the dealer area', async () => {
  visit('/app/home', { ...user, scope: 'platform' });
  expect(await screen.findByText(/403 · Access denied/)).toBeTruthy();
});
it('clears identity after logout', async () => {
  visit('/app/home', user);
  fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
  expect(screen.queryByText(user.fullName)).toBeNull();
  expect(call).toHaveBeenCalledWith('/auth/logout', {});
});
it('initiates an MFA challenge without displaying the admin workspace', async () => {
  visit('/login/admin');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Continue' }).disabled).toBe(false),
  );
  call.mockResolvedValueOnce({ mfa: 'verify' });
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'test@example.invalid' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Test phrase 27!' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  const otp = await screen.findByLabelText('Authenticator code');
  expect(otp.autocomplete).toBe('one-time-code');
  fireEvent.change(otp, { target: { value: '123456' } });
  expect(otp.value.length).toBe(6);
  expect(screen.queryByText('Requests')).toBeNull();
});
it('validates confirmation before submitting', async () => {
  const send = vi.fn();
  render(
    <Form submit={send} label="Save">
      <Passwords />
    </Form>,
  );
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Test phrase 27!' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), {
    target: { value: 'Different value' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
});
it('handles an unavailable API without exposing secrets', async () => {
  visit('/login/dealer');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' }).disabled).toBe(false));
  call.mockRejectedValueOnce(Error('Service unavailable'));
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9999999999' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Test phrase 27!' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Service unavailable');
});

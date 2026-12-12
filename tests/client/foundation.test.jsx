// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../client/src/App.jsx';
import { api, normalizeApiError } from '../../client/src/lib/api.js';
import { Input } from '../../client/src/components/ui.jsx';

afterEach(cleanup);

function visit(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
}

const health = { success: true, data: { status: 'ok' } };
const ready = { success: true, data: { ready: true, database: 'connected' } };

describe('status checks', () => {
  it('loads, reports a known outage separately and rechecks both endpoints', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValueOnce(health)
      .mockRejectedValueOnce({ status: 503, code: 'NOT_READY' })
      .mockResolvedValueOnce(health)
      .mockResolvedValueOnce(ready);
    visit();
    expect(screen.getByRole('button', { name: /Checking/ }).disabled).toBe(true);
    expect(await screen.findByText('Not ready')).toBeTruthy();
    expect(screen.getByText('Reachable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));
    expect(await screen.findByText('Ready')).toBeTruthy();
    expect(get.mock.calls.map(([path]) => path)).toEqual([
      '/health',
      '/ready',
      '/health',
      '/ready',
    ]);
  });

  it('handles an unreachable API, malformed responses and retries', async () => {
    vi.spyOn(api, 'get')
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce('<html>')
      .mockResolvedValueOnce(health)
      .mockResolvedValueOnce(ready);
    visit();
    expect(await screen.findByText('Unreachable')).toBeTruthy();
    expect(screen.getByText('Unknown')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry checks' }));
    expect(await screen.findByText('Ready')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('cancels in-flight probes on navigation', () => {
    const get = vi.spyOn(api, 'get').mockImplementation(() => new Promise(() => {}));
    visit();
    fireEvent.click(screen.getByRole('link', { name: 'Dealer workspace' }));
    expect(get.mock.calls.every(([, options]) => options.signal.aborted)).toBe(true);
    expect(screen.getByText(/public layout preview/)).toBeTruthy();
  });

  it('keeps error codes and request IDs without propagating raw responses', () => {
    const error = normalizeApiError({
      response: { status: 503, data: { code: 'NOT_READY', requestId: 'id', message: 'private' } },
    });
    expect(error).toMatchObject({ status: 503, code: 'NOT_READY', requestId: 'id' });
    expect(error.message).not.toContain('private');
    expect(normalizeApiError({ code: 'ECONNABORTED' }).code).toBe('TIMEOUT');
  });
});

describe('public routes', () => {
  it.each([
    ['/login', 'Sign in'],
    ['/request-access', 'Request access'],
    ['/app', 'Dealer workspace'],
    ['/admin', 'Admin console'],
    ['/403', '403 · Access denied'],
    ['/404', '404 · Page not found'],
    ['/missing', '404 · Page not found'],
  ])('renders %s without a credential form or data requests', (route, title) => {
    const get = vi.spyOn(api, 'get');
    const { container } = visit(route);
    expect(screen.getByRole('heading', { name: title })).toBeTruthy();
    expect(container.querySelector('input,form')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('updates the admin navigation disclosure state', () => {
    visit('/admin');
    const button = screen.getByRole('button', { name: 'Toggle navigation' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('associates a reusable input with its label', () => {
    render(<Input label="Search" />);
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeTruthy();
  });
});

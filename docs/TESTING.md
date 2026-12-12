# Verification guide

Run from the project root with Node 24.14+ within 24.x and npm 11. On Windows PowerShell replace npm with npm.cmd if needed.

```sh
npm ci
npm run format:check
npm run lint
npm test
npm run build
npm audit
```

CI installs dependencies from the root lockfile on Linux, then checks formatting, lint, tests and the production client build. It has no deployment step or database secrets. Audit results are a separate local check. Review the dependency path and test changes before accepting remediation. Do not force upgrades.

## Automated coverage and isolation

- `tests/server/status.test.js` uses Supertest with the Express factory, a logger spy and an injected readiness function. It verifies health, changing readiness, request IDs, headers, CORS, throttling, JSON limits, unknown paths, internal errors and safe logs.
- `tests/server/config.test.js` validates defaults, invalid settings, URI syntax and test isolation. An in-memory event emitter stands in for Mongoose to check state and closure. URI parsing opens no socket.
- `tests/client/foundation.test.jsx` uses Vitest, jsdom, Testing Library, MemoryRouter and mocked Axios calls. It covers loading, failed probes, unavailable database, retry, cleanup, normalization, all public routes, labelled input and navigation state.
- Run an individual file with `npm test -- tests/server/status.test.js`. Vitest disables env-file loading, sets NODE_ENV to test and clears MONGODB_URI. The connection adapter refuses to open during Vitest. Tests do not import server.js, use real credentials or contact Atlas. **These are not live database integration tests.**
- Do not loosen these protections for integration work. Plan a separate suite with an explicit disposable target and environment-specific credentials. Future Playwright work belongs to Phase 14.

## Local verification

1. With an empty development URI, run `npm run dev`. Open http://localhost:5173 and confirm the API is reachable, the database is not ready, and refresh changes the displayed time.
2. Use the proxy and check the direct API on 127.0.0.1:5000. Health must return 200 with a fresh request ID. Readiness must return 503 NOT_READY when disconnected. A missing API path returns a JSON 404. The following commands use PowerShell 7.

   ```powershell
   Invoke-RestMethod http://localhost:5173/api/v1/health
   (Invoke-WebRequest http://localhost:5173/api/v1/ready -SkipHttpErrorCheck).StatusCode
   (Invoke-WebRequest http://127.0.0.1:5000/api/v1/missing -SkipHttpErrorCheck).StatusCode
   ```

3. To verify a live connection, stop the servers. Set only an isolated development Atlas URI in server/.env and restart. Wait for the database.connected event, then verify readiness 200 with ready true and database connected. Refresh the status page. Do not print the URI. Confirm connection and shutdown without inserting data. If no target exists, record this check as blocked.
4. To inspect the frontend outage state, run only `npm run dev:client`. Expect Unreachable and Unknown. Start `npm run dev:server` in another terminal and use Retry checks. Confirm Enter and Space work for buttons and expandable rows, Escape dismisses the About dialog, and focus is visible.
5. Visit /login, /request-access, /app, /admin, /403, /404 and an unknown URL. Check for public placeholders only. At phone widths test bottom navigation and the admin toggle. At 768 px check dealer header navigation. At 1024 px and above check both sidebars. Verify no horizontal clipping.
6. Inspect client/dist/sw.js after the production build. The precache must contain public assets only. Check for no navigation fallback, API handlers or private documents. Run `git check-ignore server/.env client/.env.local` and confirm both examples remain eligible for Git.

## Acceptance

All 16 criteria in [PROGRESS.md](PROGRESS.md) must have evidence. Tests and production build must pass, and the responsive layouts and genuine development connection must be verified independently. A mocked connected state or an expected 503 alone cannot close the database criterion. Record blockers and the date of each live check without private identifiers.

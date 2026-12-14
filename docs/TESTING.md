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
- `tests/server/access.test.js` runs a separate real integration suite. `tests/server/replica.js` launches a pinned MongoDB 8.3.16 single-node replica set for each run. It requires Vitest test mode, an empty application URI and no MongoDB memory server overrides. It validates the loopback host, exact process port, generated database and replica-set identity. The fixture creates random test credentials, scopes its application role to that database and cleans up the server on teardown. No existing database is dropped. Keep the Phase 1 connector guard intact.
- The first run requires access to MongoDB's binary distribution and enough local space for the archive and extracted binary. The download cache is under `node_modules/.cache/sumitr-mongo`. The Windows archive is about 882 MB. The runner verifies its published MD5 checksum. A cold integration startup has a four-minute timeout. Subsequent runs reuse the cached binary. Use `npm.cmd test -- tests/server/access.test.js` to run the database scenarios together. They share a disposable workflow fixture in file order.
- Tests exercise actual password hashing with a reduced test cost, signed cookies and rotation races, masked interactive input via test streams, OTP binding, TOTP generation, MFA recovery, two business scopes, role changes, staff capacity races, suspension, audit redaction and MongoDB authorization. A Nodemailer test transport captures mail in memory. No real email or physical authenticator is involved.
- `tests/client/access.test.jsx` exercises routing, form errors, visibility and logout with simulated responses. `tests/client/transport.test.jsx` checks single-flight refresh and no login retry. Browser layout checks are separate. These tests do not certify the live Atlas grants, SMTP delivery or physical authenticator enrollment.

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
5. Visit /login, /request-access, /app, /admin, /403, /404 and an unknown URL. The landing and preview pages must contain no private data. Check the dealer and admin login pages and request form at 320, 768 and 1280 px. Verify no horizontal clipping.
6. Inspect client/dist/sw.js after the production build. The precache must contain public assets only. Check for no navigation fallback, API handlers or private documents. Run `git check-ignore server/.env client/.env.local` and confirm both examples remain eligible for Git.

## Phase 2 live acceptance procedure

Use an approved development environment, synthetic identities and controlled mailboxes. Do not record authentication material. Do not provision data with the currently overprivileged account.

1. Follow [local setup](../README.md). Verify the active role, exact database, denial of a read against an invented outside namespace, TLS, direct health, readiness and proxied readiness. A broad grant must leave account operations unavailable. Check for access.ready on the restricted target.
2. Run the interactive initial admin command on an approved empty development target. Confirm hidden password entry and duplicate rejection. Sign in via `/login/admin`. Before enrollment verify access requests are forbidden. Scan the QR in an authenticator, enter its current code and securely save the recovery set once. Test the next time step and one recovery code. Confirm previously used values fail.
3. Submit a request at `/request-access/new`. Check pending status, reject one with a reason and approve another. Independently test a direct invitation. Confirm actual inbox receipt, the emailed link, one-time code, cooldown, expiry, resend invalidation, activation and mobile/password sign-in. Exercise the password reset and security notification. Record inbox outcomes without tokens or recipient details.
4. Create a second synthetic business. Check foreign record reads, staff mutation attempts, owner self-protection, staff invitations and reduced limits. Suspend a member and then a business. Re-enable both and check old sessions remain invalid. Inspect the sanitized audit events. Check mobile, tablet and desktop navigation, keyboard operation, refresh, logout and browser back navigation.
5. Keep provider evidence, local test results and the [acceptance checklist](PROGRESS.md) separate. Do not begin the next phase automatically.

## Phase 1 acceptance

All 16 criteria in [PROGRESS.md](PROGRESS.md) must have evidence. Tests and production build must pass, and the responsive layouts and genuine development connection must be verified independently. A mocked connected state or an expected 503 alone cannot close the database criterion. Record blockers and the date of each live check without private identifiers.

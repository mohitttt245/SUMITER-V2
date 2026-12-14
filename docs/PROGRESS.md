# SUMITR execution report

**13 December 2026 · Phase 2 implemented and tested in isolation. Live acceptance remains open.** See [section V](#v-phase-2-implementation--13-december-2026) for the latest evidence, outstanding prerequisites and acceptance checklist.

**12 December 2026 · Phase 1 accepted. All 16 criteria passed.** The original verification closed the two outstanding checks for a live MongoDB Atlas connection and connected readiness. Sections A–U preserve the foundation and prerequisite checks.

## A. Repository inspection

The original project folder contained two PowerPoint references only. There were no app sources, manifests, workspace lockfiles, project environment files, CI or reusable configuration. Read slide text in all 17 admin and 24 dealer slides. Neither deck was changed. The initial Git root was the Windows user profile on an unborn master branch. A new repository inside SUMITR V2 uses main. The parent repository was left untouched.

Node 24.14.0 and npm 11.9.0 were available. The effective npm registry was the public npm registry. No inherited project dependencies needed migration. The development URI was unavailable during the first run. It was configured locally before final acceptance.

## B. Implementation summary

Added npm workspaces, a responsive React status page, seven requested routes plus a fallback, public access and workspace previews, an Axios client, PWA assets, a shared Express API with operational middleware and Mongoose lifecycle, isolated tests, CI and permanent project documentation. No live sign-in, role enforcement, business operations, messaging, seeds or deployment are included.

## C. Files created

The inventory groups source and configuration files by directory. It excludes dependencies, Git metadata and generated builds.

| Directory                           | Files                                                                                                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root                                | .gitattributes, .gitignore, .prettierignore, .prettierrc.json, AGENTS.md, README.md, eslint.config.js, package.json, package-lock.json, vitest.config.js |
| .github/workflows                   | ci.yml                                                                                                                                                   |
| client                              | .env.example, index.html, package.json, vite.config.js                                                                                                   |
| client/public                       | sumitr.svg                                                                                                                                               |
| client/src                          | App.jsx, main.jsx, styles.css                                                                                                                            |
| client/src/components               | Brand.jsx, ui.jsx                                                                                                                                        |
| client/src/features/status          | NetworkArt.jsx, StatusPage.jsx, useStatus.js                                                                                                             |
| client/src/layouts                  | AuthLayout.jsx, WorkspaceLayouts.jsx                                                                                                                     |
| client/src/lib and client/src/pages | api.js and PublicPages.jsx respectively                                                                                                                  |
| server                              | .env.example, package.json                                                                                                                               |
| server/src                          | app.js, server.js                                                                                                                                        |
| server/src/config                   | database.js, env.js                                                                                                                                      |
| server/src/middleware               | errorHandler.js, notFound.js, requestId.js, requestLogger.js                                                                                             |
| server/src/modules/status           | status.controller.js, status.routes.js, status.service.js                                                                                                |
| server/src/utils                    | ApiError.js, ApiResponse.js, logger.js                                                                                                                   |
| tests/client and tests/server       | foundation.test.jsx, config.test.js, status.test.js                                                                                                      |
| docs                                | API.md, ARCHITECTURE.md, BUSINESS_RULES.md, DATABASE.md, DECISIONS.md, DESIGN_SYSTEM.md, PERMISSIONS.md, PRD.md, PROGRESS.md, ROADMAP.md, TESTING.md     |

## D. Existing files modified

The initial implementation preserved both presentations in docs/references. Final verification changed only this report. The local environment file, source, manifests, lockfile and Git history were left unchanged.

## E. Direct dependencies added

- Client runtime — react and react-dom 19.3.1, react-router-dom 7.18.7, axios 1.22.0 and lucide-react 1.90.0.
- Client build — Vite 8.4.2, @vitejs/plugin-react 6.3.1, Tailwind CSS and @tailwindcss/vite 4.3.5, vite-plugin-pwa 2.0.0.
- Server — Express 5.3.0, Mongoose 9.13.4, Zod 4.6.7, cors 2.8.6, express-rate-limit 8.7.6 and Helmet 8.3.1.
- Tooling — concurrently, ESLint 10, @eslint/js, eslint-plugin-react-hooks, globals, Prettier, Vitest 4, Supertest, jsdom and Testing Library for React and DOM. See package-lock.json for exact resolutions. The remaining approved stack is deferred in [architecture](ARCHITECTURE.md).

## F. Architecture decisions

Two interface layouts share one feature-based client and one Express modular monolith. Application creation is separate from runtime startup. The status service reads injected readiness. No model is needed for probes. Development can start without MongoDB, production rejects a blank URI, and test mode disables live connections. The PWA only precaches public static resources. See [decisions](DECISIONS.md) for assumptions and pending business choices.

## G. Environment setup

The local server/.env passed the application validator with explicit development mode, the expected local port and origin, and an Atlas URI using verified TLS. The effective URI matched the local file. The default client uses /api/v1. See the [root setup guide](../README.md) for configuration instructions.

## H. Commands and checks executed

- Inspected the project tree, Git status, repository root, tool versions, npm configuration and package metadata. Used git init with main to isolate the project. Read PowerPoint XML without changing the decks.
- Ran `npm.cmd install`, targeted dependency resolution, `npm.cmd ci`, `npm.cmd ls` and `npm.cmd audit` against public npm. A clean install reproduced the final lockfile.
- Ran `npm.cmd run dev`, `npm.cmd run dev:client`, `npm.cmd run dev:server`, `npm.cmd run format`, `npm.cmd run format:check`, `npm.cmd run lint`, `npm.cmd test` and `npm.cmd run build`.
- Used local HTTP requests, browser checks, an invalid PORT startup check and an in-process SIGTERM signal check. The first sandboxed localhost attempt timed out. Running the local servers outside the sandbox allowed both direct and proxied requests.
- At final acceptance, reran `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run test`, `npm.cmd run build` and `npm.cmd audit`. The existing backend and Vite servers occupied the configured ports. A fresh instance of server/src/server.js ran on a temporary loopback port with the same development configuration. The port override applied only to that process.

## I. Test results

**34 tests in 3 files passed.** API tests inject readiness, the Mongoose state test uses a stand-in and the UI tests mock HTTP. No automated test opened MongoDB. The initial clean install exposed a test-runner import of a client-only plugin. Vitest now uses the built-in JSX transform.

The initial local checks through both Express and Vite returned health 200, unconfigured readiness 503 NOT_READY and unknown route 404 NOT_FOUND. An invalid port exited with code 1 and a field-only diagnostic. With MongoDB unconfigured, the standalone signal check logged shutdown.complete and exited with code 0.

**Final live verification, separate from the 34 automated tests.** The fresh backend emitted database.connected and a read-only ping succeeded on the same Mongoose connection. The selected database matched the driver's resolved configuration. No business records were read or written.

| Request             | Fresh backend              | Existing backend           | Vite proxy                 |
| ------------------- | -------------------------- | -------------------------- | -------------------------- |
| GET /api/v1/health  | 200, ok                    | 200, ok                    | 200, ok                    |
| GET /api/v1/ready   | 200, ready true, connected | 200, ready true, connected | 200, ready true, connected |
| GET /api/v1/missing | 404, NOT_FOUND             | 404, NOT_FOUND             | 404, NOT_FOUND             |

All nine responses passed the contract checks, including unique request IDs, no-store and the configured browser origin. The browser displayed **API Reachable** and **Database Ready** on initial load and after Refresh status updated the check time. Both indicators fit at 320 px. The temporary backend handled shutdown, logged database.disconnected and shutdown.complete, and exited with code 0. The two servers already running before verification were left untouched.

Browser checks covered 320, 390, 640, 768, 1200 and default desktop widths across the public page and shells. Verified dealer bottom, tablet and sidebar navigation, desktop admin sidebar and keyboard expansion on mobile. Fixed narrow sign-in text wrapping and dialog focus restoration. Verified Escape returns focus, the database row expands and refresh updates the time. With the API stopped, the page showed Unreachable and Unknown. Retry restored Reachable and Not ready after the API restarted.

## J. Lint and formatting

ESLint passed with zero warnings allowed. Prettier was applied to source and documentation. The final format check passed.

## K. Production build

Vite production client build passed. The PWA generated a manifest and service worker. Inspected the four precached entries — one JS bundle, one stylesheet, the icon and manifest. No API or private content was listed. Installation on physical devices and production hosting were not tested.

## L. Security and dependency checks

Initial audit reported four moderate findings in the Workbox dependency chain. A scoped Workbox override resolved glob 14.0.9. The final acceptance audit reported **zero known vulnerabilities**. No forced audit fix was run. All 670 external entries in the current lockfile used registry.npmjs.org and had integrity metadata.

Git ignored server/.env and the file was absent from the index and available commit history. Both examples were tracked. No matches for the checked secret values appeared in tracked files or built client assets. Request tests verified server-issued IDs, security headers, restricted browser origin, throttling, parser limits, generic failures and exclusion of raw request content from logs. No commit, push, database write or deployment was made during verification. These checks do not certify production security.

## M. Known limitations and blockers

**No Phase 1 acceptance blockers remain.** The project owner identified this Atlas target as development and the active configuration explicitly selected development mode. The URI omits a database name, so the driver uses its default. Atlas project isolation and database privileges were not independently audited. Set an explicit development database name and confirm access boundaries before introducing persistent writes. Live network interruption and reconnect, write permissions, transactions and remote GitHub Actions execution were outside this verification.

## N. Manual verification

The [testing guide](TESTING.md) describes how to repeat these checks. The live results are recorded in section I. No application code changes were required.

## O. Acceptance checklist

| #   | Criterion                       | Evidence and status                                                                                       |
| --- | ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Root development commands       | Passed. Both combined and independent commands started.                                                   |
| 2   | Frontend startup                | Passed. Vite served the browser locally.                                                                  |
| 3   | Backend startup                 | Passed with valid development configuration and a live Atlas connection.                                  |
| 4   | Frontend reaches health         | Passed. Browser reached Express through the proxy.                                                        |
| 5   | Live development MongoDB        | Passed. Fresh Mongoose connection and read-only Atlas ping succeeded.                                     |
| 6   | Accurate readiness              | Passed. Observed 503 when unconfigured and 200 when connected, directly and through Vite.                 |
| 7   | Environment validation          | Passed. Defaults, errors and test isolation checked.                                                      |
| 8   | Consistent errors               | Passed. Supertest and live HTTP checks.                                                                   |
| 9   | Dealer and admin shells         | Passed. Both have explicit public previews.                                                               |
| 10  | Responsive behavior             | Passed. Browser checks at phone, tablet and desktop widths.                                               |
| 11  | Automated tests                 | Passed. 34 of 34.                                                                                         |
| 12  | Lint                            | Passed. No warnings or errors.                                                                            |
| 13  | Production client build         | Passed. Vite and service worker generated.                                                                |
| 14  | Project documentation           | Passed. Two root guides and eleven project documents.                                                     |
| 15  | No committed credentials        | Passed. Local environment ignored, absent from Git history and checked secrets absent from tracked files. |
| 16  | Preserve existing functionality | Passed. No prior app and no changes to original decks.                                                    |

## P. Preparation for Phase 2

If Phase 2 is authorized later, confirm the approval authority, initial platform administrator, membership switching, invitation and OTP limits, recovery, suspension and session revocation requirements. Agree on the capability matrix and isolated two-business test fixtures. No Phase 2 work has begun.

## Q. Phase 2 pre-implementation check — 12 December 2026

**Not ready for Phase 2.** Phase 1 remains accepted at 16/16. The live connection still selects the driver default `test` because the configured URI omits its database path. The application account also has write permissions beyond the development database. No Phase 2 features were started.

- **Development configuration.** The runtime selected development mode and used the URI from the ignored server/.env. Mongoose confirmed the selected database as `test` on a fresh Atlas connection. A read-only ping succeeded over TLS. The default database on this cluster is not an isolated test environment.
- **API.** The configured backend and Vite proxy each returned HTTP 200 for GET /api/v1/health and GET /api/v1/ready. A fresh backend on a temporary loopback port returned the same results, including connected readiness, and shut down cleanly. Readiness measures connection state only.
- **Permissions.** The authenticated session reported the `atlasAdmin` role and effective write privileges across databases. This review used session metadata only. No business records were accessed or changed. Atlas project separation, network access rules and actual write or transaction behavior were not independently verified.
- **Test isolation.** All 34 existing tests passed with a deliberately invalid inherited URI. Vitest disabled environment-file loading, cleared the URI and enforced the application's test connection guard. These tests use no live database. A separate, one-off automated check used a fresh, uniquely named database on a disposable, loopback-only MongoDB replica set with no Atlas credentials. Ping and health passed. Readiness returned 503 before connection, 200 while connected and 503 after disconnect. The temporary instance stopped and its scratch files were removed. This check is separate from the regular test command. Future database-backed tests need their own disposable replica set and must never inherit the application URI.
- **Repository checks.** ESLint, Prettier and the production build passed. npm audit reported zero known vulnerabilities. Git ignores real environment files, including server/.env. Only the two example files are tracked. No project dependencies, source code or environment files were changed.

### Actions identified in the initial check

1. In server/.env, set the database path in `MONGODB_URI` to `/sumitr_dev` immediately before the query string. Preserve the existing connection options. If there is no query string, append the path after the host list.
2. Use a dedicated application account with access limited to `sumitr_dev`, such as a database-scoped `readWrite` grant. Keep administrative credentials out of the application and tests.
3. Restart the backend and repeat the live database selection, permission and endpoint checks. Confirm the selected database is exactly `sumitr_dev` before starting Phase 2.

## R. Phase 2 database blocker recheck — 12 December 2026

**NOT READY for Phase 2.** Phase 1 remains accepted at 16/16. Both database blockers remain open. No Phase 2 implementation has started.

| Check                | Verification evidence                                                                                                                                                                                                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Selected database    | The effective development URI matched server/.env but omitted the database path. A fresh Mongoose connection selected `test`. The required database is `sumitr_dev`.                                                                                                                                         |
| Atlas connectivity   | The backend connected over TLS and its live ping succeeded. A temporary connection failure also occurred during verification. Readiness recovered from 503 to 200.                                                                                                                                           |
| Application role     | The authenticated session matched the configured account. It reported exactly one role, `readWriteAnyDatabase`. The earlier `atlasAdmin` role was absent.                                                                                                                                                    |
| Effective scope      | Session privilege metadata showed find, insert, update and remove permissions across databases. The required grant is `readWrite` restricted to `sumitr_dev`.                                                                                                                                                |
| Cross-database check | A read probe targeting a randomly named collection in `sumitr_dev` was allowed. A zero-batch find and a filtered collection metadata request were also allowed on a random, nonexistent database outside that scope. Both should have been denied. No production namespace or business records were queried. |
| HTTP and frontend    | The fresh backend, configured backend and Vite proxy returned HTTP 200 for GET /api/v1/health and GET /api/v1/ready on the successful recheck. The browser showed **API Reachable** and **Database Ready** before and after refresh. These indicators verify connectivity only.                              |
| Existing suite       | All 34 tests in 3 files passed with an invalid inherited URI. Vitest disabled environment-file loading and cleared the URI. The test guard blocked connections through the application adapter.                                                                                                              |
| Quality and security | Formatting, lint and the production build passed. npm audit reported zero known vulnerabilities. Git ignores server/.env and its path was absent from the index and available history. Only environment examples are tracked. No checked secret values appeared in tracked files or the built client.        |

### Isolated transaction verification

A separate one-off check used the project's Mongoose library and a disposable single-node MongoDB 8.3.16 replica set. It stripped inherited database settings and verified the loopback address, process port, unique database name and replica-set identity before writing synthetic records.

- A two-collection transaction kept both writes invisible to another reader until commit. Both were visible after commit.
- An intentional abort persisted neither new document. A duplicate-key failure on the second write also rolled back the first.
- Health returned 200. Readiness moved from 503 to 200 and back to 503 after disconnect.

The temporary backend and replica set stopped cleanly. The disposable test files were removed. No existing database was deleted. Atlas checks were read-only. The live session reported session support and a replica-set or router topology. Atlas write transactions, project-level isolation and network access rules were not independently tested. The transaction check is separate from the 34 repository tests.

### Remaining actions

Set the database path in server/.env to `/sumitr_dev` immediately after the host list and before the query string. Replace `readWriteAnyDatabase` with only `readWrite` on `sumitr_dev`. Restart the backend and verify the selected name, effective grants and explicit denial of the same cross-database probes on a fresh connection.

## S. Phase 2 prerequisite check — 13 December 2026

**Blocked before implementation.** Section O records Phase 1 acceptance at 16/16 on 12 December. The current checkout could not reproduce the live development connection in criterion 5 or the connected HTTP 200 result in criterion 6.

- The ignored `server/.env` selected development mode but had a blank `MONGODB_URI`. No process override was present. A fresh backend reported an unconfigured database. Express and the Vite proxy both returned HTTP 200 for `GET /api/v1/health` and HTTP 503 with `NOT_READY` for `GET /api/v1/ready`. The temporary servers stopped after verification.
- The tracked `server/.env.example` had an unstaged credential-bearing setting with no database path. Parsing it locally resolved the default `test`. It was never used to connect. The checked credential was absent from the indexed example, available commit history, other tracked files and built client. Both environment files were left for the project owner to correct. Keep the example blank before staging any changes.
- `npm.cmd run format:check`, `npm.cmd run lint`, `npm.cmd test` (34/34 in three files) and `npm.cmd run build` passed. `npm.cmd audit` against public npm reported zero known vulnerabilities. The existing tests use simulated database state. No Atlas role or transaction was verified in this run.

Resume after the ignored runtime file selects `sumitr_dev` and the example contains only placeholders. Check a fresh Atlas ping, the selected name, a single database-scoped `readWrite` grant, denial outside that scope and connected HTTP 200 readiness directly and through Vite. No Phase 2 implementation or acceptance was claimed.

## T. Configuration correction and live retry — 13 December 2026

**Earlier check.** The local configuration was corrected, but Atlas TLS negotiation failed at this point. Section U records the subsequent successful connection and outstanding role issue.

- With the owner's approval, moved only the MongoDB setting into the blank field in the ignored `server/.env`, corrected the database path and restored the tracked example to its indexed blank template. The other settings were preserved. The development configuration passes validation and the driver resolves `sumitr_dev` before connecting. The checked credential was absent from tracked files, available Git history and built client assets. Moving it did not rotate it.
- Two fresh backend runs retried the connection. DNS resolved all three Atlas hosts and TCP connected on port 27017. Node received TLS alert 80 (`ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR`) on each host, including a TLS 1.2 retry. An independent Windows TLS 1.2 handshake also failed on each host. Certificate verification stayed enabled. The failure preceded database authentication, so the password, live database selection, effective role and cross-database denial remain unverified. No Atlas records were accessed.
- Express and Vite each returned HTTP 200 for `GET /api/v1/health` and HTTP 503 with `NOT_READY` for `GET /api/v1/ready` after the correction. Temporary servers stopped cleanly. The existing suite passed 34/34, lint and formatting passed, the production build succeeded and npm audit reported zero known vulnerabilities.

Check the development cluster's availability and the current outbound IP against its project IP access list using the [Atlas connection troubleshooting guide](https://www.mongodb.com/docs/atlas/troubleshoot-connection/). The access list has not been independently inspected and the cause of the handshake failure is unconfirmed. Rotate the previously misplaced password in Atlas and update only the ignored local setting. Recheck the live database, restricted role, denial probes and connected readiness before implementation. No Phase 2 features or dependencies were added.

## U. Live TLS, database and access verification — 13 December 2026

**Atlas connectivity recovered. Excessive database permissions blocked live use.** Phase 1 remained accepted at 16/16. The live connection and connected readiness results in section O were reproduced before implementation.

### Runtime and network

- Windows x64, Node.js 24.14.0, npm 11.9.0, Node-linked OpenSSL 3.5.5, Mongoose 9.13.4 and MongoDB Node.js driver 7.9.1. Git for Windows ships a separate OpenSSL 3.2.1. No standalone OpenSSL command was on PATH.
- The effective configuration matched the ignored `server/.env`. The driver parsed a standard three-host replica-set URI with TLS, authentication against `admin` and an explicit `sumitr_dev` database path. The example remained blank. No checked credential appeared in tracked files, available Git history or the built client. Credential rotation was not independently confirmed.
- Windows resolved each configured member to an IPv4 address. Separate Node DNS A-record queries returned `ECONNREFUSED` for all three. [Node's OS lookup and direct DNS resolver use different paths](https://nodejs.org/docs/latest-v24.x/api/dns.html#implementation-considerations). TCP port 27017 and certificate-verified TLS 1.3 succeeded on all three members. No certificate checks were disabled. The prior alert 80 was no longer reproducible and its cause remains unconfirmed.
- WinHTTP reported direct access. No manual Windows proxy, proxy configuration URL, application proxy, proxy environment override, connected Windows VPN profile, obvious active tunnel adapter or Atlas hosts-file entry was detected. These checks cannot rule out upstream filtering. No local or Atlas network settings were changed.

### Live checks and remaining action

- The root checks passed with `npm.cmd run format:check`, `npm.cmd run lint`, `npm.cmd test` (34/34 across three files) and `npm.cmd run build`. `npm.cmd audit` reported zero known vulnerabilities. No dependency changed. These tests are separate from the live Atlas checks below.
- A Node backend and Vite were already listening on ports 5000 and 5173. Fresh backend runs on loopback port 5017 authenticated with the configured account, selected exactly `sumitr_dev` and passed a read-only ping. The reported replica-set name and members matched the configuration. The fresh instance, existing backend and Vite proxy each returned HTTP 200 for both `GET /api/v1/health` and `GET /api/v1/ready`, with valid response bodies and no-store. Temporary instances shut down cleanly. The existing servers were left running.
- Fresh authenticated sessions reported exactly one role, `readWriteAnyDatabase`. The account did not have `atlasAdmin`. Effective privileges included cross-database find, insert, update and remove. A zero-batch read in `sumitr_dev` succeeded. A zero-batch find and a name-filtered collection metadata request also succeeded against a randomly named, nonexistent database outside that scope. No production namespace or business record was queried and no writes were attempted.
- An authorized [Atlas database user administrator](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) must replace the broad grant with only `readWrite` on `sumitr_dev` for the configured account, or switch the ignored local setting to a dedicated account with that scope. Adding a narrow grant while retaining the broad one leaves access unrestricted. Confirm a fresh session has the single intended role and both outside-scope probes receive authorization denials before Phase 2. Rotate the previously misplaced credential if still outstanding.

## V. Phase 2 implementation — 13 December 2026

**25 of 28 criteria verified against the stated test environments. Two have partial live evidence and one is blocked. Phase 2 is not accepted for live use.** Following the instruction to start, implementation proceeded on a disposable, authenticated MongoDB replica set. The overprivileged Atlas account was used only for the read-only prerequisite checks. No real account, existing record, deployment, environment file or Git history was changed by the implementation. Phase 3 has not started.

### Scope and files

The starting checkout was the Phase 1 JavaScript workspace on main with an existing progress update, a shared lockfile and two example environment files. The original three test files and phase-one status implementation remain intact. The following changes cover all seven implementation milestones.

| Milestone              | Work and evidence                                                                                                                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1 Database           | Ten explicit models, compound, partial unique and TTL indexes, scoped startup and idempotent provisioning in `server/src/modules/access/models.js`. The initial three checks passed on a real replica set.                                                                                 |
| 2.2 Authentication     | `shared.js`, `routes.js`, `sessions.js` and `email.js` implement validation, CSRF, signed cookies, sessions, refresh replay handling, password changes and recovery. Thirteen backend checks passed at this stage.                                                                         |
| 2.3 Onboarding         | `directory.js` and `onboarding.js` add requests, review, invitations, email challenges, identity consent and atomic activation. Eighteen checks passed.                                                                                                                                    |
| 2.4 Admin              | `server/src/admin.js`, `adminPrompt.js` and `mfa.js` add interactive bootstrap, encrypted TOTP, mandatory verification, recovery codes and authenticated replacement. Twenty-two checks passed before later security additions.                                                            |
| 2.5 Business isolation | `permissions.js` and `business.js` enforce the allowlists, active scopes, staff and invitation visibility, transactionally serialized capacity, profile updates and suspension. Thirty-two checks passed at this stage.                                                                    |
| 2.6 Interfaces         | `client/src/features/access` contains auth.jsx, transport.js, forms.jsx, public.jsx and workspace.jsx. New access.css and client/public/workspace.svg support both interfaces. Updated client/index.html, main.jsx, App.jsx, both layouts and PublicPages.jsx. All 26 client tests passed. |
| 2.7 Verification       | Added tests/server/access.test.js, client.js, replica.js and tests/client/access.test.jsx and transport.test.jsx. Added scoped database authorization, account suspension, authenticator reset and security checks. The final access suite has 39 backend checks.                          |

The remaining integration changes are `server/src/config/access.js`, `server/src/modules/access/runtime.js`, server/src/app.js, server/src/server.js, server/.env.example, the root and server manifests and package-lock.json. Updated AGENTS.md, README.md and the eleven Markdown guides under docs. The change set has 26 new files and 25 modified tracked files, including this pre-existing report.

Direct server additions are bcrypt 6.0.0, cookie-parser 1.4.7, jsonwebtoken 9.0.3, nodemailer 10.6.6, otplib 13.6.0 and qrcode 1.5.4. The root test dependency is mongodb-memory-server-core 12.0.0. All 747 external lock entries checked use the public npm registry and include integrity metadata. No forced audit remediation was applied.

### Verification record

- Ran `npm.cmd install` for the listed dependencies, targeted `npm.cmd test -- tests/server/access.test.js` and `npm.cmd test -- tests/client` throughout implementation, followed by `npm.cmd run format`, `npm.cmd run format:check`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd audit` against public npm, `npm.cmd ls` and `git diff --check`. The full suite passed **86/86 in six files** (34 original and 52 new). Lint, formatting, production build and diff checks passed. Audit found zero known vulnerabilities. The service-worker precache contained four static assets without private routes or API responses.
- A disposable MongoDB 8.3.16 replica set on loopback ran real transactions, unique indexes, rollback, session rotation, replay and independently scoped authorization. The generated application user had only readWrite on its unique database. Both outside-database probes returned authorization code 13 there. Simultaneous approvals, activations and refresh attempts each produced one winner. Four concurrent staff invitations for one seat produced one creation and three conflicts. Two independent businesses and multiple identities exercised forbidden reads, updates, invitations, elevation, switching and suspensions.
- A Nodemailer test transport captured messages locally. Authentication used real bcrypt with test cost 4, JWTs and TOTP verification. The bootstrap prompt ran with simulated terminal streams and hidden password assertions. No real administrator was created. QR creation, replay protection, single-use recovery and replacement were tested programmatically. No physical authenticator or live inbox was tested.
- Browser review used the built client with account APIs offline. Inspected dealer and admin sign-in and the access-request form at 320 px, 768 px and desktop width. Protected routes, permission navigation, validation, sign-out and refresh behavior also passed client tests with simulated responses. A live authenticated browser walkthrough is still outstanding.
- **Atlas recheck after implementation** — the new backend authenticated to `sumitr_dev` and pinged it. Health and readiness returned 200 on the fresh listener, existing listener and Vite proxy. The live account still reported `readWriteAnyDatabase`. Both outside-scope probes were allowed. The Phase 2 role guard returned false. The local access secrets and SMTP transport were unconfigured. No live provisioning or writes ran. Temporary listeners, preview and replica set stopped. The pre-existing servers were left alone.
- The real environment file remains Git-ignored. Secret placeholders in the example are blank. A comparison of the checked configured credential against tracked and new source files, available history and built assets found no match. No commit, push or deployment occurred.

### Acceptance checklist

| #   | Criterion               | Result and evidence                                                              |
| --- | ----------------------- | -------------------------------------------------------------------------------- |
| 1   | Phase 1 preservation    | Passed · 16/16 historical, original tests, status and live probes                |
| 2   | Dealer login            | Passed · real hashing and session on isolated MongoDB                            |
| 3   | Admin login             | Passed · valid password issues a restricted challenge                            |
| 4   | Mandatory admin MFA     | Partial · enforced in tests, physical app enrollment outstanding                 |
| 5   | Super Admin bootstrap   | Partial · masked input and uniqueness tested, operator-run CLI pending           |
| 6   | Access requests         | Passed · normalized validation and duplicate constraints                         |
| 7   | Admin review            | Passed · authorization, rejection and concurrent approval                        |
| 8   | Direct invitations      | Passed · creation, expiry, resend, revoke and failure behavior                   |
| 9   | Genuine email OTP       | Blocked · SMTP account and controlled inbox required                             |
| 10  | Activation              | Passed · verified grant, identity consent and concurrent redemption              |
| 11  | Password recovery       | Passed · test mail, generic response, grant expiry and revocation                |
| 12  | Sessions                | Passed · refresh, duplicate use, device revocation and sign-out                  |
| 13  | CSRF                    | Passed · origin and signed double-submit checks                                  |
| 14  | Role permissions        | Passed · platform and membership allowlists, immediate override changes          |
| 15  | Tenant isolation        | Passed · two-business API denial tests on isolated replica                       |
| 16  | Staff invitations       | Passed · scoped invitation, consent, activation and revocation                   |
| 17  | Staff limits            | Passed · reservation race, suspension, expiry, reactivation and over-limit state |
| 18  | Business suspension     | Passed · login, redemption and old sessions blocked                              |
| 19  | Audit history           | Passed · recorded actions and sensitive-value checks                             |
| 20  | Responsive UI           | Passed for sampled public screens and tested route behaviors                     |
| 21  | Original tests          | Passed · 34/34                                                                   |
| 22  | New tests               | Passed · 52/52                                                                   |
| 23  | ESLint                  | Passed                                                                           |
| 24  | Prettier                | Passed                                                                           |
| 25  | Production client build | Passed                                                                           |
| 26  | Dependency audit        | Passed · zero known vulnerabilities                                              |
| 27  | Documentation           | Passed · setup, workflows, roles, indexes, API and evidence updated              |
| 28  | Secret handling         | Passed for checked values and files · no commit made                             |

### Outstanding live prerequisites

Replace the Atlas account's grant with only `readWrite` on `sumitr_dev` and repeat both denial probes. Rotate the previously misplaced password if needed. Configure five independent access secrets and SMTP privately following [setup](../README.md#enable-phase-2-locally). Restart and verify `access.ready` before any account creation. Use `npm.cmd run admin:create` only on the intended, restricted development target. Follow the [manual verification steps](TESTING.md#phase-2-live-acceptance-procedure) for the physical authenticator, actual mail and authenticated browser flows. Review the [API](API.md), [indexes](DATABASE.md), [roles](PERMISSIONS.md) and [session and recovery design](ARCHITECTURE.md). Single-process throttling, in-process delivery and total factor loss recovery still require operational review. Keep Phase 3 on hold until Phase 2 acceptance and explicit authorization.

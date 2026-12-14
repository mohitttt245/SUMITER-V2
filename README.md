# SUMITR 2.0

SUMITR Enterprises is preparing a B2B platform for a pilot of 200 independent dealer businesses. The Phase 1 status page and public previews are available alongside Phase 2 authentication, business onboarding and staff administration. [Current verification and limitations](docs/PROGRESS.md) include live release prerequisites. No commerce features are enabled.

## Run locally

Use Node.js 24.14 or newer within 24.x and npm 11. Run commands from the directory containing the root package-lock.json. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

```powershell
npm.cmd ci
if (-not (Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
npm.cmd run dev
```

Before starting, set `MONGODB_URI` in the ignored `server/.env` to an isolated **development** MongoDB Atlas URI with a database name. Use a development-only user and approved network access. Never paste the URI into a ticket, console output or chat. Restart the server after changing environment files. A blank development URI still allows status and UI work, with readiness returning 503. This mode cannot verify a live connection.

Open [the status page](http://localhost:5173/). Vite proxies `/api/v1` to Express at `http://127.0.0.1:5000`. A healthy connected instance shows **Reachable** and **Ready**. Expand either row for an explanation and refresh after resolving an outage. The page distinguishes a known 503 from an unknown database state.

| Root command           | Purpose                                                        |
| ---------------------- | -------------------------------------------------------------- |
| `npm run dev`          | Start both development servers and stop them together          |
| `npm run dev:client`   | Start Vite on port 5173                                        |
| `npm run dev:server`   | Start the Express listener with Node watch mode                |
| `npm run build`        | Create the production client and service worker in client/dist |
| `npm run lint`         | Check JavaScript and JSX with ESLint                           |
| `npm test`             | Run Vitest, Supertest, disposable replica-set and UI tests     |
| `npm run admin:create` | Bootstrap the first Super Admin interactively                  |
| `npm run format`       | Apply Prettier to project sources and documentation            |
| `npm run format:check` | Check formatting without editing files                         |

Use Ctrl+C to stop development. The standalone server entry point is `npm start --workspace server`. CI installs the root lockfile and runs checks. It has no deployment step.

## Configuration

- Node loads the optional server/.env relative to the server workspace. Process variables take precedence. Zod validates NODE_ENV, PORT, CLIENT_URL and MONGODB_URI. Development defaults to port 5000 and the exact browser origin http://localhost:5173. Changing PORT also requires adjusting the Vite proxy target. Production requires a URI and should explicitly set the real browser origin. Use a separate production secret store and database, never a development credential.
- Client defaults work without a file. Copy client/.env.example to client/.env only to customize VITE_API_URL or VITE_APP_NAME. Vite values are public. Keep the same-origin API prefix and route it through the production reverse proxy before the SPA fallback.
- Automated tests ignore real environment files and block application database connections. A separate test fixture downloads a version-pinned MongoDB binary on first use and creates an isolated local replica set. See [verification and isolation](docs/TESTING.md).

## Enable Phase 2 locally

1. Use a dedicated development replica set. Explicitly select `sumitr_dev` in the URI path, keep certificate verification enabled and grant the application account only `readWrite` on this database. Remove any broader roles. Restrict network access to approved addresses. Rotate any previously exposed password. Use an independent deployment and secret store for production.
2. Keep your existing ignored `server/.env`. Compare its **field names** with [the example](server/.env.example). Keep `CLIENT_URL` and `APP_PUBLIC_URL` equal to the browser origin (default http://localhost:5173). Use HTTPS in production. Do not put server credentials in client variables or in the example.
3. Set five independent secrets. The following optional Node command creates a new, ignored file containing random values without writing them to the console. Run once from the project root, transfer the assignments privately to the matching fields in `server/.env` and remove the temporary file after secure storage. It refuses to overwrite a file. Do not replace already deployed keys this way.

   ```powershell
   node -e "const c=require('node:crypto'),fs=require('node:fs'); const keys=['JWT_SECRET','JWT_REFRESH_SECRET','OTP_SECRET','MFA_CHALLENGE_SECRET','MFA_ENCRYPTION_KEY']; fs.writeFileSync('server/.env.keys',keys.map(k=>k+'='+c.randomBytes(32).toString('base64')).join('\n')+'\n',{flag:'wx',mode:0o600})"
   ```

4. Use the example's expiry, issuer and staff defaults unless intentionally changing policy. Each signing or digest secret must be strong and distinct. The encryption key must be canonical base64 for 32 random bytes. Preserve it securely to retain access to enrolled factors. Configure `SMTP_HOST`, `SMTP_PORT` (587 by default), `SMTP_SECURE` (false for required STARTTLS, true for implicit TLS), `SMTP_USER`, `SMTP_PASS` and a bare approved sender address in `MAIL_FROM`. Missing transport settings keep email delivery unavailable. Cloudinary, WhatsApp and commerce settings are unused.
5. Restart the server. With no access secrets in development, only foundation endpoints work. A partial key set fails validation. Configured access needs a live database and the exact role before collection and index setup. Check for `access.ready`. A 200 from `/api/v1/ready` alone cannot confirm access. Keep authentication disabled if you see `access.scope_denied`.
6. On the intended restricted development database, run `npm.cmd run admin:create` once from an interactive terminal. Supply the verified administrator’s full name, email and a hidden password twice (12 characters minimum, 72 UTF-8 bytes maximum). The operator confirms the initial admin address out of band. This action creates a real privileged identity and audit record. No default account is created on startup.
7. Visit [Admin sign in](http://localhost:5173/login/admin). Scan the enrollment QR, confirm a current code and privately store all ten recovery codes. Use [Request access](http://localhost:5173/request-access/new) for an application or invite a business in the admin console. Activate via invitation and email code. Dealers use [mobile sign-in](http://localhost:5173/login/dealer). Protected homes are `/app/home` and `/admin/home`. The original preview paths remain public and contain no private data.

Review [API contracts](docs/API.md), [permissions](docs/PERMISSIONS.md) and [manual acceptance](docs/TESTING.md) before pilot use.

## Navigate the repository

| Location                                                                                                                          | Contents                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [client](client/)                                                                                                                 | React 19, Vite, Tailwind, Router, Axios, Lucide, Context and hooks, PWA        |
| [server](server/)                                                                                                                 | Express API, runtime validation, Mongoose lifecycle and operational middleware |
| [tests](tests/)                                                                                                                   | Server contracts and frontend behavior                                         |
| [PRD](docs/PRD.md) · [Business rules](docs/BUSINESS_RULES.md) · [Permissions](docs/PERMISSIONS.md)                                | Pilot scope, commercial rules and proposed access model                        |
| [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) · [Design system](docs/DESIGN_SYSTEM.md) | Boundaries and implementation conventions                                      |
| [Roadmap](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md) · [Progress](docs/PROGRESS.md)                                        | Sequencing, proposals, open questions and verified status                      |
| [AGENTS.md](AGENTS.md)                                                                                                            | Working rules for future sessions                                              |

The original briefs are kept in docs/references. They contain illustrative screens. Review distribution rights before publishing the repository.

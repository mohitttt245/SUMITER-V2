# SUMITR 2.0

SUMITR Enterprises is preparing a B2B platform for a pilot of 200 independent dealer businesses. This repository contains the **Phase 1 foundation**. The status page is live when the local services run. All account and workspace screens are public previews with no sign-in, authorization or business records.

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
| `npm test`             | Run Vitest, Supertest and UI tests once                        |
| `npm run format`       | Apply Prettier to project sources and documentation            |
| `npm run format:check` | Check formatting without editing files                         |

Use Ctrl+C to stop development. The standalone server entry point is `npm start --workspace server`. CI installs the root lockfile and runs checks. It has no deployment step.

## Configuration

- Node loads the optional server/.env relative to the server workspace. Process variables take precedence. Zod validates NODE_ENV, PORT, CLIENT_URL and MONGODB_URI. Development defaults to port 5000 and the exact browser origin http://localhost:5173. Changing PORT also requires adjusting the Vite proxy target. Production requires a URI and should explicitly set the real browser origin. Use a separate production secret store and database, never a development credential.
- Client defaults work without a file. Copy client/.env.example to client/.env only to customize VITE_API_URL or VITE_APP_NAME. Vite values are public. Keep the same-origin API prefix and route it through the production reverse proxy before the SPA fallback.
- server/.env.example reserves JWT_SECRET, JWT_REFRESH_SECRET and expiry settings for authentication. Configure separate secrets and validate expiry rules when implemented. SMTP and MAIL_FROM belong to later delivery work. CLOUDINARY settings belong to private document storage. WHATSAPP settings cover the official Meta Cloud API, sender, business, verification, app signing and version. No external delivery or storage integration runs now. APP_TIMEZONE and APP_CURRENCY record the intended Asia/Kolkata and INR defaults for future business logic.
- Automated tests ignore environment files, disable database access and require no services or credentials. See [verification and isolation](docs/TESTING.md).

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

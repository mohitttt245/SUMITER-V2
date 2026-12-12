# Architecture

## Deployed shape under consideration

One public origin serves a React application with separate dealer and platform layouts. The reverse proxy must route `/api/v1/*` to one Express modular monolith before falling back to the SPA entry point. Express owns all persistence through Mongoose and a shared MongoDB Atlas deployment. No deployment is included in Phase 1.

```text
Dealer browser /app       ┐
Admin browser /admin      ├─ React Router → Axios → /api/v1 → Express
Public status page /      ┘                                 │
                                                   module controller
                                                            │
                                                   service → Mongoose
                                                            │
                                                  environment-specific Atlas DB
```

Two npm workspaces share a root lockfile and quality tools. All authored application code uses JavaScript ES modules. The Vite proxy targets 127.0.0.1:5000 in development. Keep Vite public variables separate from the server environment.

## Client boundaries

- `client/src/main.jsx` mounts the error boundary and browser router. `App.jsx` declares public, dealer and admin routes. The layouts contain navigation and no user identity. Context carries only workspace presentation metadata.
- Put a dealer or platform workflow under `features/<feature>` with local hooks and views. Share small UI primitives under `components`. Keep server data out of shared layout state unless multiple routes need it.
- The status hook probes both endpoints concurrently, rejects malformed success responses, cancels obsolete requests and retries on user action. An API outage leaves database state unknown. Axios normalizes transport errors without exposing raw response content. No auth token storage exists.
- The production PWA precaches only public build assets, manifest and icon. It has no navigation fallback or runtime caching rules. The API sends no-store. Never add authenticated pages, PDFs or JSON to the service worker cache.

## Server boundaries

`src/app.js` exports createApp with injected readiness, client origin and logging. Importing the factory never starts a listener or opens MongoDB. Request IDs and completion logging run before Helmet, IP limiting, restricted CORS, the 32 KiB JSON parser, versioned routes, 404 and final error translation. Logs contain a generated ID, method, route pattern or unmatched marker, status, completion and duration. Do not record raw paths, headers, bodies, query strings, fault objects or connection details.

`src/server.js` validates the environment, starts the HTTP listener and begins connecting asynchronously. The health probe can answer while the database is connecting. Initial connection selection and socket connection timeouts are each 5 seconds. Initial failures retry after 10 seconds. Mongoose handles reconnects after an established connection drops. Readiness checks the current Mongoose state on each request. A connected driver is a connection signal only. It does not prove application write permissions or transaction support.

On SIGINT or SIGTERM the process drains HTTP, cancels pending retries and closes MongoDB. A 12-second deadline bounds shutdown. The in-memory limit is local to one process. Review the proxy topology, forwarded client identity and allowed origins before any deployment. Do not blindly trust forwarded headers.

## Module contract

The status module has routes, a thin controller and a service. These probes accept no business input and persist nothing. Their tests live under tests/server. Add a model and Zod validation to each data-bearing module when that feature is authorized.

| Layer                 | Responsibility for a future dealer quotation                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| Routes and middleware | Match versioned path, authenticate, establish current membership, check capability, validate payload   |
| Controller            | Pass trusted actor context and validated fields to the service, map the result to HTTP                 |
| Service               | Resolve selling rules, enforce status transitions, verify source ownership and coordinate transactions |
| Model and data access | Scope lookup, creation, update and joins to the trusted businessId, enforce indexes                    |
| Serializer            | Whitelist fields for the dealer, platform or customer audience                                         |
| Tests                 | Check successful work, denied operations, cross-business access, replay and snapshot stability         |

Keep dependency direction from transport to service to persistence. Other modules call an owning service through its defined interface. Do not import a sibling controller or use a second module’s model to bypass policy. Use an explicit coordinating service for multi-module critical writes.

## Future trust boundaries

The backend must verify an active authenticated user, active business and active membership on every protected operation. Derive businessId from that membership. A client selection is a request to resolve a membership only. Ignore or reject caller-supplied ownership fields. Apply the same scope to object IDs, populated references, aggregates, background jobs, documents and exports. No unscoped lookup followed by UI filtering is acceptable. Check permissions again when a queued action runs. Platform actions need their own capability, purpose, limited projection and audit event. Suspension must revoke ongoing access.

## Stack by phase

The installed stack is React 19, Vite, Tailwind CSS, React Router, Axios, Lucide React, Context and hooks, Vite PWA, Node.js, Express, Mongoose and Zod. Helmet, CORS and express-rate-limit implement baseline middleware. Vitest, Supertest, jsdom and Testing Library cover the foundation.

Defer JWT, bcrypt and Nodemailer until access and delivery are designed. Introduce PDFKit and Cloudinary for protected document workflows, ExcelJS and Recharts for exports and reporting, the official Meta WhatsApp Cloud API for messaging and Playwright for later end-to-end testing. No microservices, Redux, Next.js, TypeScript, Firebase, PostgreSQL, Kubernetes or Redis are planned.

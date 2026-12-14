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

- `client/src/main.jsx` mounts the error boundary, browser router and AuthProvider. `App.jsx` declares public, dealer and admin routes. AuthContext holds current identity, permissions and temporary enrollment state. Protected routes and navigation reflect the API's authorization decisions.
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

## Phase 2 trust boundaries

The backend must verify an active authenticated user, active business and active membership on every protected operation. Derive businessId from that membership. A client selection is a request to resolve a membership only. Ignore or reject caller-supplied ownership fields. Apply the same scope to object IDs, populated references, aggregates, background jobs, documents and exports. No unscoped lookup followed by UI filtering is acceptable. Check permissions again when a queued action runs. Platform actions need their own capability, purpose, limited projection and audit event. Suspension must revoke ongoing access.

### Request and session lifecycle

The server registers the access module in the same Express factory. The production entry point loads validated access settings, verifies the authenticated database role and provisions only the access indexes. Missing development secrets leave the original status paths operational. Partial keys, reused secrets, unsafe lifetimes and malformed encryption keys fail validation. A connection event rechecks scope before enabling access routes. Do not broaden roles on a running deployment. Restart after grant changes.

The transport adapter in `modules/access/routes.js` validates the request origin, compares the signed double-submit CSRF cookie in constant time, checks rate budgets and validates Zod inputs. Services coordinate transactions and serialize explicit fields. Login identifiers normalize to E.164 for dealers and lower-case email for platform users. Bcrypt accepts 12 or more characters and at most 72 UTF-8 bytes. The default cost is 12.

Access, refresh and restricted MFA JWTs use separate signing keys, HS256, issuer, audience, expiry, purpose and a unique token ID. Session JWTs also carry the account, scope, session and family identifiers. Access lasts 15 minutes. Refresh rotates the stored SHA-256 digest without extending the original seven-day session. A replay revokes that family. Browser requests share one in-flight refresh per page and retry at most once. Two independent tabs racing a refresh can sign out that family. Access checks load current user, session, membership and business. Password changes, recovery and account suspension invalidate account versions. Session cookies are HttpOnly, SameSite Strict, use the root path and are Secure with a host-only prefix in production.

OTP challenges use cryptographic random digits and keyed digests over their binding, purpose and recipient. Attempts increment atomically. Verification grants use an opaque cookie whose digest is consumed inside the final transaction. Invitations use 256-bit random tokens. A one-time email link puts the invitation capability in the fragment. The entry point removes it before Router starts. The client exchanges it only in JSON. Session and recovery credentials never appear in URLs. The page sets a no-referrer policy.

The production mail transport requires TLS. A committed invitation remains available for administrative recovery if delivery fails. Recovery requests respond generically without waiting for SMTP. Delivery runs in-process and has no durable retry queue. Bounded per-IP rate limits and the CSRF signing scheme assume one trusted origin and one server process. Revisit forwarded IP configuration, shared throttling, CSP, mail reliability and audit retention before deployment.

### Platform authentication

The initial administrator is created in a trusted, interactive terminal. A password check produces only a five-minute restricted challenge bound to an account version and a single challenge nonce. Pending QR enrollment uses otplib and qrcode. The TOTP seed is encrypted using AES-256-GCM with a fresh nonce, the user ID and key version as authenticated context. A successful initial verification enables the credential in a transaction, records the accepted step, generates ten independent 128-bit backup codes and creates a privileged session. Later checks accept at most one 30-second step of skew in either direction and require a newer step.

Only keyed recovery digests persist. One unused code can satisfy MFA after password verification. Authenticator replacement requires an existing MFA-verified session, the current password and another unused code. The operation consumes all outstanding codes, invalidates sessions, records an audit event, sends a notification when configured and requires enrollment at the next sign-in. No email-only bypass exists. Loss of every factor requires separately governed operator recovery. No emergency bypass or public reset route is provided.

## Stack by phase

The installed stack is React 19, Vite, Tailwind CSS, React Router, Axios, Lucide React, Context and hooks, Vite PWA, Node.js, Express, Mongoose and Zod. Helmet, CORS and express-rate-limit implement baseline middleware. Vitest, Supertest, jsdom and Testing Library cover the foundation.

Phase 2 adds jsonwebtoken, bcrypt, cookie-parser, Nodemailer, otplib, qrcode and a test-only MongoDB replica-set runner. Future document, reporting and messaging tools remain deferred.

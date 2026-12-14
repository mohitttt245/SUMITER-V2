# Working on SUMITR 2.0

## Before editing

- Read README.md, docs/PROGRESS.md, docs/DECISIONS.md, docs/ROADMAP.md, and the relevant PRD, business rules, design, permissions, architecture, API, database and testing sections. Treat the reference slides as design proposals. The finalized rules take precedence.
- Check the project root, Git status, current branch, workspace manifests and root lockfile. Preserve local changes, real environment files, reference material and history. Avoid unrelated changes. Do not commit, push, deploy or migrate destructively without authorization.
- Implement only the requested phase. Keep the JavaScript ES module stack and modular monolith described in docs/ARCHITECTURE.md. Keep npm workspaces, public npm and the lockfile. Ask before changing the stack. Install dependencies only when needed.

## Protect dealer businesses

- Enforce membership, active access, tenant isolation and permissions on the backend. Derive businessId from authenticated membership and validate it for every business-owned read, write, join, export, report and job. Separate platform permissions from business permissions. Never rely on the UI for authorization.
- Never expose procurement cost, dealer purchase cost, margins or internal profit to customers. Use explicit customer-safe fields for views, PDFs, exports and notifications.
- Never implement dealer stock management. Only SUMITR controls inventory. Never override the uniform SUMITR dealer price for an individual dealer. Dealer rules change customer selling prices only.
- Use integer paise and exact calculations. Preserve sent quotations and historical financial snapshots. Avoid duplicate financial records with source links, uniqueness and idempotency. Use transactions for related critical writes. Missing costs make profit incomplete or estimated.
- Never expose or commit secrets, raw credentials, OTPs, private documents or real environment files. Keep server secrets outside VITE_ variables. Avoid logging request data or raw exceptions. Never use production data or a production database for tests.
- Keep controllers thin, validate inputs with Zod, put business logic in services, and add tests for success, failure and tenant boundaries. Maintain keyboard-accessible, responsive dealer and admin experiences. Do not cache private data.

## Before finishing

Run `npm run format:check`, `npm run lint`, `npm test` and `npm run build` from the root. Review dependency changes and audit results. Do not force audit fixes. Update relevant documentation, including progress, decisions and limitations. Report actual commands and results. Distinguish mock tests from live integration and never claim untested functionality works.

## Phase 2 access controls

- Read `server/src/modules/access` before changing an identity flow. Keep startup scope verification ahead of collection and index provisioning. Do not enable authentication with broad Atlas grants or missing keys. Readiness only checks the Mongoose connection.
- Guard each new access operation with the appropriate account scope, current session and centralized permission. Use the authenticated membership for dealer resource lookups. Keep actor revalidation and seat-changing transactions coordinated through the business record.
- Keep browser session credentials in HttpOnly cookies. Require origin and CSRF checks for mutations. Never log invitation fragments, one-time authorizations, QR payloads or request data. Send mail only after the related commit.
- Preserve the Phase 1 test guard. Database integration fixtures start a unique, authenticated loopback replica set. Never point the suite at a user-supplied URI or enable a real email transport. See [the test guide](docs/TESTING.md).

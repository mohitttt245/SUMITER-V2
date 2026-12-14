# Decision record

Recorded 12 December 2026 for the 200-business pilot. Confirmed requirements come from the written Phase 1 scope. Proposed design details require review when the relevant feature is scheduled.

## Confirmed requirements

| Decision                                                | Consequence                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| One JavaScript modular monolith with two web interfaces | Separate dealer and admin layouts share one versioned Express API and MongoDB Atlas.                                                        |
| Invitation-based access and tenant isolation            | Active authenticated membership supplies businessId. Backend permissions, revocation and preserved history are mandatory.                   |
| One effective SUMITR dealer price                       | The admin brief’s price-range illustration cannot create business-specific base prices. Dealer rules apply only to customer selling prices. |
| SUMITR-only inventory                                   | External purchases, dealer sales and quotations cannot move stock. Confirmed SUMITR orders may reserve it.                                  |
| Commercial records remain separate                      | Quote acceptance can prefill a draft. Every supplier order needs confirmation. Use immutable snapshots, source links and integer paise.     |
| One shared WhatsApp sender initially                    | Design for consent, verified events and business-scoped delivery through the official Meta Cloud API.                                       |
| Scope follows the written roadmap                       | The slides’ suggested MVP workflows remain future work. Phase 1 has no account or commerce mutations.                                       |

## Implementation choices and assumptions

- The original project contained two reference decks and no application. Git initially resolved to the Windows home directory. A project-local repository on main isolates this project. No parent history was reset.
- npm workspaces share a root lockfile. Node 24 and npm 11 match the local toolchain. Native Node environment loading, watch mode and concurrently support PowerShell without shell-specific environment assignments.
- The build uses Vite 8, its React integration and Tailwind 4. Root Vite and PWA tools serve the workspace build. A scoped Workbox override selects glob 14 to address audit findings in its older transitive dependency. Revisit on Workbox updates and verify a clean install, generated precache and production build before removing it.
- The status page remains available without MongoDB in development. Production rejects an empty URI. Readiness reports the driver state. A blank or unavailable development database leaves acceptance open.
- Development listens locally. The proposed production reverse proxy should serve the SPA and API on the same origin. The in-memory IP limit is a baseline for a single process. Validate proxy configuration and support requirements before pilot rollout.
- The logo and service illustration are provisional. Public previews make no claim about user authorization. The production PWA has a static-only cache. Offline private workflows are outside scope.

## Proposed designs for review

Use explicit capability checks, separate platform and business memberships, scoped support grants and field allowlists. Keep price history separate from quote snapshots and inventory movements separate from dealer purchase history. Use transactions, idempotency keys and persistent delivery jobs for dependent writes. See [database design](DATABASE.md) and [permission proposals](PERMISSIONS.md).

## Phase 2 decisions and proposed defaults — 13 December 2026

- The latest start instruction authorizes implementation with an isolated replica set. Keep the live access module and bootstrap closed to the overprivileged Atlas account. Foundation status still measures connectivity. Production requires explicit secrets and HTTPS. The account role must be exactly readWrite for the selected database.
- Owners and permitted platform reviewers use the [permission matrix](PERMISSIONS.md). Multi-business dealers sign in by mobile. Select the first active membership by creation ID unless the user explicitly selects another owned membership. Platform identities use email and mandatory MFA. Neither identity type can become the other through an invitation.
- Proposed defaults are five staff seats excluding the owner, 48-hour invitations, five-minute email codes, five verification attempts, 60 seconds between sends, 15-minute single-use grants and five-minute MFA challenges. Reducing capacity honors existing reservations. Owner transfer is deferred to a separately authorized workflow.
- Access and rotating refresh lifetimes default to 15 minutes and seven days. Reuse terminates that session family. Bcrypt cost defaults to 12. TOTP allows one adjacent 30-second step and rejects replay. Each enrollment issues ten single-use recovery codes. Resetting an authenticator requires full MFA access, password re-entry and another unused recovery code. There is no email-only administrator recovery or public admin signup.
- The application sends mail after commit and reports invitation delivery failure. An operator can resend an owner invitation. For failed staff delivery, revoke and invite again. Review durable delivery, key rotation and recovery after total factor loss before a production rollout.

## Open decisions by milestone

1. **Before Phase 2 acceptance** — Confirm the restricted development account, rotate the previously misplaced password if needed and verify live email, physical authenticator enrollment and operator bootstrap on an approved deployment.
2. **Before catalogue and stock** — SKU uniqueness policy, effective-date boundaries, supplier freshness, stock reservation expiry, oversell handling, cancellation, returns and split fulfilment.
3. **Before pricing and billing** — Allowed discounts and overrides, margin warnings, fractional quantities, rounding stage, quote validity and revision policy, tax eligibility, invoice numbering, credit notes and the definition of realized profit. Obtain business and qualified tax review where needed.
4. **Before reporting and messaging** — Confirm KPI denominators, active-business event definitions, missing-cost treatment in totals, support access, audit retention, export controls, consent evidence, template ownership, shared-sender reply routing and retry limits.
5. **Before launch** — Agree on service targets, backup and recovery testing, pilot cohorts, support workload and rollout gates. The reference briefs suggest a smaller walkthrough first. No pilot launch or deployment has been approved here.

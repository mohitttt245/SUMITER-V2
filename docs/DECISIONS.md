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

## Open decisions by milestone

1. **Before Phase 2** — Approvers, invite lifetime, OTP channel, retry and expiry limits, password recovery, platform MFA, session revocation, initial administrator provisioning, business switching, duplicate identity handling and membership seats.
2. **Before catalogue and stock** — SKU uniqueness policy, effective-date boundaries, supplier freshness, stock reservation expiry, oversell handling, cancellation, returns and split fulfilment.
3. **Before pricing and billing** — Allowed discounts and overrides, margin warnings, fractional quantities, rounding stage, quote validity and revision policy, tax eligibility, invoice numbering, credit notes and the definition of realized profit. Obtain business and qualified tax review where needed.
4. **Before reporting and messaging** — Confirm KPI denominators, active-business event definitions, missing-cost treatment in totals, support access, audit retention, export controls, consent evidence, template ownership, shared-sender reply routing and retry limits.
5. **Before launch** — Agree on service targets, backup and recovery testing, pilot cohorts, support workload and rollout gates. The reference briefs suggest a smaller walkthrough first. No pilot launch or deployment has been approved here.

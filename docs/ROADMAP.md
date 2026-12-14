# SUMITR delivery roadmap

Each phase needs explicit scope, tests and updated documentation. The references illustrate the eventual experience. They do not authorize early implementation. Phase 1 is accepted. Phase 2 has an isolated implementation with outstanding live checks. Phase 3 has not started.

| Phase | Scope                                       | Evidence required to progress                                                                                             |
| ----- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1     | Foundation and documentation                | Root commands, status probes, real development DB check, responsive public shells, CI and project guides                  |
| 2     | Authentication and business isolation       | Approval, invite, OTP, credentials, revocation, separate platform and dealer membership checks, two-business denial tests |
| 3     | Responsive dealer/admin UI                  | Protected navigation and accessible adaptive layouts across target sizes                                                  |
| 4     | Catalogue and uniform pricing               | Master SKU controls, one dealer price per effective period and private procurement cost                                   |
| 5     | Suppliers, procurement and SUMITR inventory | Platform receipts, stock movement history, reservations model and availability checks                                     |
| 6     | CRM and reminders                           | Scoped customers, leads, meetings, follow-up outcomes and timeline                                                        |
| 7     | Pricing engine and quotations               | Exact paise, pricing precedence, immutable revisions and safe customer PDFs                                               |
| 8     | SUMITR orders and fulfilment                | Explicit confirmation, concurrency-safe reservations, fulfilment and purchase source links                                |
| 9     | Dealer external purchases                   | External supplier purchases without SUMITR stock or revenue effects                                                       |
| 10    | Sales and invoices                          | Separate sale and invoice records, reviewed GST and non-GST formats and numbering                                         |
| 11    | Payments, expenses and reports              | Partial collections, balances, cost coverage, expenses and traceable profit estimates                                     |
| 12    | WhatsApp and notifications                  | Consent, templates, verified events, document sharing, durable delivery and retry handling                                |
| 13    | Admin operations and analytics              | Approvals, support access, audited platform actions, metric definitions and distinct platform revenue                     |
| 14    | Security, performance and testing           | End-to-end Playwright flows, isolation regression, accessibility and pilot-load validation                                |
| 15    | Deployment and pilot launch                 | Approved infrastructure, recovery rehearsal, monitoring, staged onboarding and support for 200 businesses                 |

Record results and outstanding acceptance criteria in [PROGRESS.md](PROGRESS.md). No phase transition is automatic.

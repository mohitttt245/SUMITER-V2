# SUMITR product requirements

## Purpose and users

The pilot serves 200 independent dealer businesses. A dealer should be able to take a lead through follow-up, product selection, quotation, purchasing, sale and collection without losing the customer history. SUMITR Enterprises needs to manage business access, catalogue pricing, procurement, stock, fulfilment and platform performance separately from each dealer’s accounting.

Both interfaces share a versioned Express REST API and MongoDB Atlas. Each business has an independent workspace. The service derives identity from active membership and scopes every owned record by businessId. A platform role and a dealer role grant different capabilities. Customer data, quotations, margins, purchases, sales, payments, reports and staff must remain isolated.

## Dealer application

Design for a phone first, then tablet, laptop and desktop. The target workflow is as follows.

1. **Home and CRM.** Surface the next due action, leads, meetings and follow-ups. Search customer histories and retain notes and outcomes. A dealer can return to the task that opened the customer profile.
2. **Catalogue and comparison.** Browse SUMITR products, compare specifications and review availability. The base dealer price is uniform. Customer presentations hide costs and profit. Business settings and authorized staff manage selling rules.
3. **Quotations.** Build and review a draft, apply the price hierarchy, save a sent snapshot and share a customer-safe PDF. Track outcomes. An accepted quote may prefill a purchase draft. A user must confirm any order separately.
4. **Purchasing.** Order directly from SUMITR or record an external supplier purchase. Link a SUMITR order to the corresponding dealer purchase where applicable. Keep the original quotation and the actual purchase distinct even when quantities differ. There is no dealer stock ledger.
5. **Sales and collections.** Record the sale, issue a GST or non-GST invoice as applicable to the issuing business, record partial payments and show unpaid balances. Expenses may link to a quote or invoice. Reports distinguish billed, collected, outstanding and estimated profit.
6. **Operations.** Manage business settings, permissions and staff. Use the official WhatsApp Cloud API for consent-aware messaging, documents and reminders in its own phase.

## SUMITR Admin Console

Design for desktop first with navigation and tables usable on narrow screens.

| Area                             | Required outcome                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Dashboard and business analytics | See account activity, approvals, stock alerts and platform revenue. Separate dealer-reported figures from SUMITR transactions.             |
| Access and account management    | Review requests, issue invitations, suspend and restore access, preserve records and trace sensitive changes.                              |
| Catalogue and dealer pricing     | Maintain master products, private procurement costs, a single uniform dealer price per effective period and price history.                 |
| Suppliers, procurement and stock | Manage SUMITR suppliers and incoming supply. Track physical, reserved, available and incoming stock, movements and low-stock alerts.       |
| Fulfilment                       | Review confirmed dealer orders and coordinate reservations and fulfilment. External purchases and dealer sales cannot change SUMITR stock. |
| Platform operations              | Administer platform staff and roles, settings, WhatsApp, audit logs and support cases. Restrict sensitive detail access.                   |

## Required controls

- No open registration. An approved request or direct invitation leads to a single-use expiring invitation, OTP verification and a password set by the user. Administrators cannot view dealer passwords. Suspension removes active access and retains history.
- SUMITR controls procurement cost and the same dealer price for every business. The selling methods are percentage markup, percentage gross margin, fixed profit and manual price. Resolve an authorized quotation line first, then product, category, business default and finally the SUMITR dealer price.
- Store authoritative money in integer paise and use exact arithmetic. Preserve financial snapshots. Missing purchase costs make profit incomplete or estimated. Keep quotations, orders, purchases, sales, invoices, payments and expenses as separate records.
- Available stock equals physical less reserved. Quotes never reserve stock. Only confirmed SUMITR orders may initiate reservation. There is no dealer warehouse management.
- Start WhatsApp with one shared SUMITR number. Include customer consent, approved templates, verified webhooks, delivery status, persistent jobs, retries and duplicate prevention. Support quotation and invoice PDFs, reminders and order notifications.

See [business rules](BUSINESS_RULES.md) for invariants and [permissions](PERMISSIONS.md) for pending role decisions.

## Phase 2 access requirements and implementation

The current workflows cover dealer sign-in with an Indian mobile number and password, business applications, platform approval or direct invitations, email verification, activation and staff management. Administrators use email, password and a mandatory second factor. There is no self-registration. Account security includes session revocation, password changes, dealer recovery and administrator recovery codes.

An approved request or platform invitation establishes a pending business. Only a verified, unexpired activation creates an active membership. A dealer with multiple memberships chooses among their own active workspaces. The profile and staff API derives its scope from the current session. All owner and staff access remains subject to business suspension.

Both interfaces are mobile-first for Phase 2. The protected homes contain only account and access navigation. Other pilot functionality described above is future work. [Progress](PROGRESS.md) separates disposable-database verification from live release checks.

## Phase 1 boundary and evidence

Phase 1 includes the repository, public service checks, responsive layout shells, tooling, tests and documentation. It creates no business records and provides no accounts, commerce workflows, delivery or deployment. The acceptance record is in [progress](PROGRESS.md).

The [dealer brief](references/SUMITR_Mobile_App_UX_Flows_CTO_Review.pptx) and [admin brief](references/SUMITR_Admin_Console_UX_CTO_Brief.pptx) informed the workflow descriptions. Their sample data, thresholds, role suggestions and release sequencing are illustrative. The written business requirements and [15-phase roadmap](ROADMAP.md) govern delivery.

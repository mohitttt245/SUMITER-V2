# Access and permissions

## Confirmed boundaries

- No public self-registration. SUMITR approval or a direct invitation precedes the expiring single-use invite, OTP and user-created password. No staff role may view passwords. A suspended account must immediately lose active access without erasing historical records.
- Every protected operation requires backend enforcement. A business action needs active user, business and membership plus the relevant capability. The server supplies businessId. Never grant platform permissions through a dealer membership, or dealer access through a platform title.
- Only SUMITR controls master procurement cost, uniform dealer price, inventory and platform fulfilment. Dealers control customer selling rules within their own business. Manual quotation prices require authorization.
- Customer-facing outputs cannot contain internal cost, margin or profit. Cross-business data access is denied to dealers. Keep staff, CRM, financial records and business reports scoped. Limit sensitive admin actions and maintain audit history.

Phase 1 implements no authentication or role checks. Public layout previews contain no restricted data. The role names and allocations below require business approval.

## Proposed platform grants

| Role              | Starting capabilities                                                                   | Withhold pending approval                                                                   |
| ----------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Super Admin       | Manage platform staff, policy, exceptional approvals and platform settings              | Any routine access to identifiable dealer customers, raw exports or dealer profit           |
| Operations Admin  | Review business requests, issue invitations, manage account status and order fulfilment | Platform role administration, master price publication, dealer cost and margin detail       |
| Catalogue Manager | Maintain products, supplier terms and effective price proposals, review SUMITR stock    | Publishing prices without review, stock corrections, suspension, broad exports              |
| Support Agent     | View masked account state and manage assigned support cases                             | Unmasked customer records, credential access, cost fields, financial writes and bulk export |

## Proposed business grants

| Role        | Starting capabilities inside the active business                                               | Withhold pending approval                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Owner       | Manage settings, invite staff, set selling rules, review dealer costs, reports and collections | Exceptional discount limits, irreversible adjustments and delegation policy                |
| Manager     | Coordinate leads, quotes, purchases, sales, invoices and collections                           | Staff role changes, margin settings, unrestricted profit/export and manual price overrides |
| Sales Staff | Work assigned customers, follow-ups and quotation drafts                                       | Dealer costs, profits, purchase confirmation, discounts, payment edits and exports         |

No role in either table bypasses the confirmed restrictions. In particular, dealer cost visibility never includes internal SUMITR procurement cost.

## Decisions before granting access

Define the exact action and field matrix, reviewer separation, limits on seats and discounts, MFA for platform staff, account recovery and revocation, and whether one person may belong to several businesses. A proposed support exception requires a case, named approver, reason, narrow scope, expiry and an audit event. Default to masked data. Confirm who may inspect unmasked fields, export records or see aggregate metrics.

For future tests, pair every allowed action with a denied role, a suspended member and a member of another business. Repeat this for direct IDs, nested references, lists, exports, reports and background jobs. Verify that denied actions neither write data nor disclose the record’s existence.

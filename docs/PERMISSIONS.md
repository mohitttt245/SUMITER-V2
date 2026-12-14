# Access and permissions

## Confirmed boundaries

- No public self-registration. SUMITR approval or a direct invitation precedes the expiring single-use invite, OTP and user-created password. No staff role may view passwords. A suspended account must immediately lose active access without erasing historical records.
- Every protected operation requires backend enforcement. A business action needs active user, business and membership plus the relevant capability. The server supplies businessId. Never grant platform permissions through a dealer membership, or dealer access through a platform title.
- Only SUMITR controls master procurement cost, uniform dealer price, inventory and platform fulfilment. Dealers control customer selling rules within their own business. Manual quotation prices require authorization.
- Customer-facing outputs cannot contain internal cost, margin or profit. Cross-business data access is denied to dealers. Keep staff, CRM, financial records and business reports scoped. Limit sensitive admin actions and maintain audit history.

## Phase 2 effective grants

`server/src/modules/access/permissions.js` is the server allowlist. Permissions below use the indicated prefix. No role implies access to another account scope. Public previews contain no private data.

| Role                         | Granted suffixes                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| platform · super_admin       | All operations_admin grants plus staff.manage and audit.read                                    |
| platform · operations_admin  | business.read, business.approve, business.invite, business.suspend, business.staff_limit.update |
| platform · catalogue_manager | None in Phase 2                                                                                 |
| platform · support_agent     | None in Phase 2                                                                                 |
| business · sales_staff       | profile.read, customer.read, customer.write, product.read, quotation.create                     |
| business · manager           | All sales_staff grants plus staff.read, order.create, report.read                               |
| business · owner             | All manager grants plus profile.update, staff.invite, staff.manage, cost.read, margin.manage    |

Future commerce and report grants do not create endpoints. The audit permission reserves a future read policy. There is no audit editing operation. The global account suspension API requires platform.staff.manage and excludes Super Admin targets. Admin MFA is required even for roles with empty grants.

Owners can restrict staff permissions to any subset of their own grants within the target role's ceiling. An empty override removes all optional permissions. No client may change an existing role, edit its own grants, remove the owner, impersonate a user or grant platform access. Changes apply on the next request. Dealer sessions bind exactly one membership. Switching first checks the selected membership against the authenticated user, then replaces that session. Scope checks precede lookup by foreign ID, with 403 for missing permissions and 404 for unavailable scoped records.

## Future allocations for business review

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

## Decisions before expanding access

Review future field access, reviewer separation and discount limits before expanding the matrix. A proposed support exception requires a case, named approver, reason, narrow scope, expiry and an audit event. Default to masked data. Confirm who may inspect unmasked fields, export records or see aggregate metrics.

For future tests, pair every allowed action with a denied role, a suspended member and a member of another business. Repeat this for direct IDs, nested references, lists, exports, reports and background jobs. Verify that denied actions neither write data nor disclose the record’s existence.

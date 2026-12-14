# SUMITR business rules

Access controls below apply to Phase 2. Commerce remains future work.

## Access and ownership

A dealer works inside one authenticated business membership at a time. Each owned record includes businessId. The API must reject cross-business references even when the caller knows the exact record ID. This includes queries, staff lists, reports, PDFs and queued actions. Platform permissions are separate from business capabilities.

An approved request or a direct invitation starts activation. Only a valid, unexpired, unused invitation and successful OTP verification allow the recipient to set a password. Administrators never see passwords. Suspension revokes active access while keeping quotations, financial records and audit history intact.

### Implemented approval and seat policy

- A pending application never provisions an account. Each normalized email and each mobile number can have one pending application. Reviewers can reject with a reason, approve once or directly invite an owner. Approval, invitation and the corresponding audit records share a transaction. An owner invitation expires after 48 hours by default. Resending replaces the secret. Revocation archives the pending business. No ownership transfer or last-owner removal is available.
- Email verification does not verify the mobile number. An existing identity must match both contacts, prove ownership of the invitation and sign in to consent. A verified email alone never attaches another business. Optional GSTIN validation checks the format only.
- The default limit is five staff members, excluding the owner. Each active manager or sales staff membership and each valid pending staff invitation consumes one seat. Revoked or expired invitations and suspended memberships consume none. Activation exchanges a reserved seat for an active membership. A lower limit preserves existing staff and their outstanding reservations. Block additional invitations and reactivations while capacity is exhausted.
- Seat-changing operations take a transaction write on the business before calculating occupancy. A concurrent change retries against fresh counts. Staff suspension revokes that membership's sessions. Business suspension revokes all sessions in its scope, rejects activation and prevents new sign-ins there. Reactivation never restores revoked sessions. Global identity suspension is reserved for the Super Admin.

## Prices and customer quotations

SUMITR controls the master catalogue, private procurement cost, uniform dealer price and effective price history. Every dealer receives the same base price at a given effective time. Never add a business-specific base price override. A dealer independently sets the customer selling price.

Evaluate the **first applicable** customer price in this order.

1. Authorized manual quotation line price.
2. Product-specific selling rule.
3. Category-specific selling rule.
4. Business default selling rule.
5. SUMITR base dealer price.

Let C be base cost in paise and r be a percentage represented in basis points. These formulas describe the commercial intent. Use integer numerators and denominators and an agreed rounding policy before persisting totals.

| Method                  | Selling price before rounding                  |
| ----------------------- | ---------------------------------------------- |
| Markup percentage       | C × (10,000 + r) ÷ 10,000                      |
| Gross margin percentage | C × 10,000 ÷ (10,000 − r), with r below 10,000 |
| Fixed profit            | C + fixed profit in paise                      |
| Manual                  | Authorized selling amount in paise             |

For a ₹100 base, 20% markup gives ₹120 and 20% gross margin gives ₹125. These examples illustrate different denominators and set no commercial defaults. Confirm discount precedence, limits, rounding and tax treatment before implementation.

A sent quotation keeps the product description, quantities, selling prices, discounts, applicable taxes, terms and totals as sent. Freeze internal cost basis and provenance separately for authorized review. Revisions must preserve earlier snapshots. Never reprice sent documents from today’s catalogue. A customer-facing comparison, response, PDF, shared link or WhatsApp message must exclude procurement cost, dealer purchase cost, internal margin and gross profit.

## SUMITR inventory and purchases

Only SUMITR Enterprises maintains inventory. Track physical, reserved and incoming quantities, movement history and low-stock alerts. **Available = physical − reserved**. Incoming supply stays separate until receipt. Do not create dealer warehouses, stock adjustments or ledgers.

| Event                             | Effect                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Quote drafted, shared or accepted | No reservation. Acceptance may create an editable purchase draft.                                                        |
| Dealer confirms a SUMITR order    | May reserve available SUMITR units under the approved reservation policy. Guard concurrent writes and record the source. |
| External purchase recorded        | Dealer purchase history only. No SUMITR order, stock movement or platform revenue.                                       |
| Dealer sale entered               | Dealer commercial record only. No SUMITR stock movement.                                                                 |
| SUMITR order linked to purchase   | Link the matching source and prevent a second financial entry on replay.                                                 |

Dealers can order directly from SUMITR or record purchases from external suppliers. Before placing an order, verify supplier, current rate, availability and quantities. The final purchase may differ from the quoted lines. Preserve both versions. Never auto-confirm a supplier order from quote acceptance.

## Documents, payments and reports

Keep quotations, orders, purchases, sales, invoices, payments and expenses separate. A quotation expresses an offer. A sale records the dealer’s transaction. An invoice documents an amount billed. Only applied payments reduce the balance due. A partial payment leaves the remainder outstanding. Do not count both the sale and its invoice as additional revenue.

The issuing business must use the applicable GST or non-GST format. Confirm legal eligibility, required fields, tax calculation, invoice series and correction policy before launch. No compliance determination or tax engine exists today. Expenses may optionally reference a quotation or invoice.

Store monetary amounts as integer paise. Do not use floating-point arithmetic for authoritative totals. Keep the source amounts, currency, rounding decisions and snapshots. Use transactions for critical linked changes and idempotent identifiers for duplicate prevention.

Keep SUMITR revenue separate from dealer-reported sales and purchases. Gross profit requires attributable purchase costs. If any cost is missing, label the result incomplete or estimated and show coverage. Never treat missing cost as zero. Report receipts, balances, expenses and profit separately with time window and data source.

## WhatsApp

Use the official Meta WhatsApp Business Platform Cloud API. Begin with a common SUMITR number. Bind each job to the sending business, recipient consent, approved template when applicable, and an authorized document snapshot. Quotation and invoice PDFs, payment reminders and order updates are planned.

Verify webhooks before processing, deduplicate events, persist jobs and delivery states, and retry transient failures with a bounded policy. Recheck consent and business access before delivery. Shared sender identity must never permit cross-business access. No live provider calls are part of Phase 1.

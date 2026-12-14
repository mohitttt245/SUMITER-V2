# SUMITR REST API v1

## Implemented public endpoints

The base path is `/api/v1`. These two status operations require no credentials. All API responses have a new server-generated X-Request-Id header and Cache-Control set to no-store. Requests with an Origin header must match CLIENT_URL. Same-origin clients use the Vite proxy in development.

| Request            | HTTP result   | Meaning                                                                     |
| ------------------ | ------------- | --------------------------------------------------------------------------- |
| GET /api/v1/health | 200           | The API is responding. No database operation is attempted.                  |
| GET /api/v1/ready  | 200           | Mongoose reports a connected database.                                      |
| GET /api/v1/ready  | 503 NOT_READY | Database is unconfigured, connecting or disconnected. The client can retry. |

### Response shape

Successful responses contain success, message and data. The following values illustrate the contract.

```json
{
  "success": true,
  "message": "Service is running",
  "data": {
    "status": "ok",
    "service": "sumitr-api",
    "timestamp": "2026-12-12T00:00:00.000Z",
    "requestId": "example-request-id"
  }
}
```

```json
{
  "success": true,
  "message": "Service is ready",
  "data": { "ready": true, "database": "connected" }
}
```

Errors contain success, message, code and requestId. Readiness also supplies a limited data object.

```json
{
  "success": false,
  "message": "Database is not ready",
  "code": "NOT_READY",
  "requestId": "example-request-id",
  "data": { "ready": false, "database": "disconnected" }
}
```

A missing or malformed readiness response leaves the browser’s database indicator unknown. Only a valid ready response confirms connection. Avoid returning hosts, URIs, environment data, parser internals or stack traces.

### Current errors

| HTTP | Code                                        | Condition                                                       |
| ---- | ------------------------------------------- | --------------------------------------------------------------- |
| 400  | INVALID_JSON                                | Malformed JSON or disallowed JSON primitive                     |
| 403  | ORIGIN_FORBIDDEN                            | Browser origin is outside the configured allowlist              |
| 404  | NOT_FOUND                                   | No route matches the method and path                            |
| 413  | PAYLOAD_TOO_LARGE                           | JSON body exceeds 32 KiB                                        |
| 415  | UNSUPPORTED_CHARSET or UNSUPPORTED_ENCODING | Unsupported JSON representation                                 |
| 429  | RATE_LIMITED                                | More than 120 requests per IP in the process’s 60-second window |
| 500  | INTERNAL_ERROR                              | Unexpected server failure with a generic message                |
| 503  | NOT_READY                                   | Database readiness check is negative                            |

## Implemented Phase 2 operations

All paths below are relative to `/api/v1`. JSON mutations require the exact browser Origin, cookies and an `X-CSRF-Token` obtained from `GET /auth/csrf`. Send `{}` for actions without fields. The signed CSRF cookie is HttpOnly. Retain the returned nonce only in memory. GET requests reject unknown query fields. Inputs are strictly validated. Dealer requests cannot select a business by header, URL or payload. The one explicit membership selection is checked against the current user.

### Authentication

| Method and path                             | Body or result                                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| GET /auth/csrf                              | CSRF nonce in data.token                                                                             |
| POST /auth/dealer/login                     | mobile, password, optional membershipId                                                              |
| POST /auth/admin/login                      | email, password. Returns mfa equal to setup or verify and a restricted cookie                        |
| POST /auth/admin/mfa/setup                  | Challenge only. Returns a private QR data URL in data.qr                                             |
| POST /auth/admin/mfa/confirm                | code. Enables MFA, sets session cookies and returns ten recoveryCodes once                           |
| POST /auth/admin/mfa/verify                 | Current authenticator code in code                                                                   |
| POST /auth/admin/mfa/recovery               | Unused recovery code in code                                                                         |
| POST /auth/admin/mfa/reset                  | Full MFA session, currentPassword and a separate unused recovery code in code. Signs out all devices |
| POST /auth/refresh                          | Rotate the refresh cookie and renew access within the absolute session lifetime                      |
| GET /auth/me                                | Current account, scope, effective permissions, session ID and own available memberships              |
| POST /auth/switch                           | membershipId. Revalidates ownership and replaces the current dealer session                          |
| GET /auth/sessions                          | Own unexpired, unrevoked sessions. Supports cursor and limit                                         |
| DELETE /auth/sessions/:id                   | Revoke one owned session                                                                             |
| POST /auth/logout and POST /auth/logout-all | Revoke this session or all sessions and clear cookies                                                |
| POST /auth/password/change                  | currentPassword, password, confirmPassword                                                           |
| POST /auth/password/forgot                  | Dealer mobile only. Generic response regardless of eligibility or email availability                 |
| POST /auth/password/verify                  | mobile, code. Sets a short-lived single-use authorization cookie                                     |
| POST /auth/password/reset                   | password, confirmPassword. Requires recovery authorization, revokes sessions                         |

### Onboarding

Owner input consists of fullName, mobile, email, businessName, businessType, address (line1, optional line2, city, state, pin) and optional gstin. Codes and PIN codes are strings. New records return 201. Successful actions return 200. Invitation creation reports delivery as `accepted` or `unavailable`. SMTP acceptance does not establish inbox delivery.

| Method and path               | Body or result                                                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST /access-requests         | Owner input, creates a pending request only                                                                                                          |
| POST /invitations/validate    | token in JSON. Returns business, role, name and masked email                                                                                         |
| POST /invitations/request-otp | token. Sends only to the stored recipient                                                                                                            |
| POST /invitations/verify-otp  | token, code. Sets an HttpOnly grant bound to the invitation                                                                                          |
| POST /invitations/activate    | token plus password and confirmPassword for new users. Existing dealers must sign in as the same identity and submit token and consent equal to true |

### Platform and dealer workspaces

| Method and path                                                              | Operation                                                                              |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| GET /admin/access-requests and GET /admin/access-requests/:id                | Review list and detail                                                                 |
| POST /admin/access-requests/:id/approve                                      | Optional numeric staffLimit, atomic pending business and invitation                    |
| POST /admin/access-requests/:id/reject                                       | Required reason                                                                        |
| GET /admin/businesses and GET /admin/businesses/:id                          | Directory, profile, seat use and current owner invitation                              |
| POST /admin/businesses/invite                                                | Owner input and optional numeric staffLimit                                            |
| PATCH /admin/businesses/:id/staff-limit                                      | Integer staffLimit from 0 to 10000                                                     |
| POST /admin/businesses/:id/suspend and POST /admin/businesses/:id/reactivate | Required reason, business-wide status change                                           |
| POST /admin/accounts/:id/suspend and POST /admin/accounts/:id/reactivate     | Required reason. Super Admin only, no Super Admin target. Global identity action       |
| POST /admin/invitations/:id/resend and POST /admin/invitations/:id/revoke    | Owner invitation replacement or revocation. Revocation archives the pending business   |
| GET /business/profile and PATCH /business/profile                            | Read current business or update businessName, businessType, address and optional gstin |
| GET /business/staff and GET /business/invitations                            | Scoped memberships and outstanding staff invitations                                   |
| POST /business/staff/invite                                                  | fullName, email, mobile, role (manager or sales_staff)                                 |
| PATCH /business/staff/:id/permissions                                        | permissions array restricted to the target role and grantor                            |
| POST /business/staff/:id/suspend and POST /business/staff/:id/reactivate     | Required reason. Membership ID only                                                    |
| POST /business/invitations/:id/revoke                                        | Revoke a staff invitation in the current business                                      |

Listings accept `limit` (1–50, default 25) and `cursor` from the last page. Admin directories support `q` and `status`. All results use the existing envelope. Status codes include 400 INVALID_CHALLENGE, 401 UNAUTHENTICATED, 403 CSRF or FORBIDDEN, 404 NOT_FOUND, 409 CONFLICT or STAFF_LIMIT, 422 VALIDATION_ERROR, 429 RATE_LIMITED or COOLDOWN and 503 ACCESS_UNAVAILABLE or EMAIL_UNAVAILABLE. Validation failures omit submitted values. Login, MFA and password checks share bounded per-IP budgets by action category. Audit data has no client mutation route.

## Conventions for future modules

Catalogue, CRM, quotes, orders, invoices, reports and WhatsApp remain unimplemented.

- Use 201 for creation, 204 for an intentional empty success, 401 for missing or invalid authentication, 403 for a forbidden capability, 404 for inaccessible foreign IDs where existence must remain private, 409 for state conflicts and 422 for invalid fields. Use stable machine codes such as UNAUTHENTICATED, FORBIDDEN, CONFLICT and VALIDATION_ERROR.
- Validate input using Zod. For a 422, extend the error envelope with `errors: [{ "field": "items.0.quantity", "message": "Enter a positive quantity" }]`. Return paths and safe messages only. Do not echo rejected values.
- Paginate lists with `data: { "items": [], "page": { "limit": 25, "nextCursor": null } }`. Use a bounded limit and opaque cursor with stable ordering. Apply tenant and permission filters before pagination.
- Send timestamps as ISO 8601 UTC values ending in Z. Use YYYY-MM-DD for date-only fields and interpret business periods in Asia/Kolkata until configurable. Store INR as integer paise. A field named totalPaise with value 12345 represents ₹123.45.
- Use authenticated membership as the source of business scope. Customer projections must whitelist fields. Require idempotency for retried financial writes and preserve sent document snapshots.

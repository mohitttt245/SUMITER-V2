# SUMITR REST API v1

## Implemented public endpoints

The current base path is `/api/v1`. There are only two application operations. Both return JSON, a new server-generated X-Request-Id header and Cache-Control set to no-store. No credentials are required. Requests with an Origin header must match CLIENT_URL. Same-origin clients use the Vite proxy in development.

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

## Future conventions, unimplemented

Authentication, business membership, catalogue, CRM, quotes, orders, invoices, reports and WhatsApp endpoints are **planned only**. The browser paths /login, /request-access, /app, /admin, /403 and /404 are UI routes. They are not API operations.

- Use 201 for creation, 204 for an intentional empty success, 401 for missing or invalid authentication, 403 for a forbidden capability, 404 for inaccessible foreign IDs where existence must remain private, 409 for state conflicts and 422 for invalid fields. Use stable machine codes such as UNAUTHENTICATED, FORBIDDEN, CONFLICT and VALIDATION_ERROR.
- Validate input using Zod. For a 422, extend the error envelope with `errors: [{ "field": "items.0.quantity", "message": "Enter a positive quantity" }]`. Return paths and safe messages only. Do not echo rejected values.
- Paginate lists with `data: { "items": [], "page": { "limit": 25, "nextCursor": null } }`. Use a bounded limit and opaque cursor with stable ordering. Apply tenant and permission filters before pagination.
- Send timestamps as ISO 8601 UTC values ending in Z. Use YYYY-MM-DD for date-only fields and interpret business periods in Asia/Kolkata until configurable. Store INR as integer paise. A field named totalPaise with value 12345 represents ₹123.45.
- Use authenticated membership as the source of business scope. Customer projections must whitelist fields. Require idempotency for retried financial writes and preserve sent document snapshots.

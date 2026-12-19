# FeedbackIQ Architecture

```text
+-------------------------------------------------------------------+
|                   React + Vite Frontend (SPA)                     |
|  Landing  |  Submit Form  |  Track Status  |  Protected Admin UI  |
|  Axios (withCredentials + X-Requested-With: FeedbackIQ +          |
|         Idempotency-Key)  |  Recharts  |  React Hook Form         |
+-------------------------------+-----------------------------------+
                                | HTTPS / JSON (CORS + CSRF guarded)
                                v
+-------------------------------------------------------------------+
|               Node.js + Express REST API (/api/*)                 |
|  Helmet | CORS | Rate Limit | NoSQL Sanitizer | Zod Validation    |
|  JWT HTTP-Only Cookie / Bearer Auth | Swagger (/api/docs)         |
+--------+-----------------------------+----------------------------+
         |                             |
         v                             v
+-------------------------+   +-------------------------------------+
|   Mongoose ODM Layer    |   |   AI Classification Orchestrator    |
|  - feedback collection  |   |  - Atomic Processing Lock           |
|  - administrators       |   |  - Exponential Backoff (transient)  |
|  - Partial unique index |   |  - Mock Classifier (keyword/rules)  |
|    on idempotency_key   |   |  - Gemini AI (@google/genai SDK,    |
|  - Aggregation Facets   |   |    Interactions API, store: false,  |
+------------+------------+   |    structured JSON + Zod validation)|
             |                +------------------+------------------+
             v                                   |
    MongoDB / Atlas (prod)                       v
    or MongoMemoryServer (dev)          Google Gemini API
```

## Security & Trust Boundaries

1. **Public Boundary**: `POST /api/feedback` (submission) and `POST /api/feedback/track` (requires matching `reference_id` + `email`). Neither exposes customer emails, internal admin notes, or internal AI diagnostics.
2. **Admin Boundary**: All read/update/delete/note/retry/export/analytics routes require a valid JWT signed with `JWT_SECRET` (HTTP-only cookie or Bearer token) and `role: "admin"`.
3. **Mutation CSRF Defense**: Cookie-authenticated `POST`/`PATCH`/`DELETE` requests require matching `Origin` host or `X-Requested-With: FeedbackIQ`.
4. **AI Prompt Boundary**: Customer title and description are isolated inside `<untrusted_customer_feedback>` tags; model output is strictly validated against allowed Zod enums before persistence.
5. **Spreadsheet Safety**: Exported CSV cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'` before RFC 4180 quoting.

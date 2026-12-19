# FeedbackIQ Database Schema

## Collection: `feedback`

| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `reference_id` | String | Required, unique, uppercase (`FIQ-YYMM-XXXXXX`) |
| `customer_name` | String | Required, trimmed, 2–100 chars |
| `email` | String | Required, lowercase, trimmed, validated email (never exposed publicly) |
| `title` | String | Required, trimmed, 4–160 chars |
| `description` | String | Required, trimmed, 12–3000 chars |
| `rating` | Number | Required, integer 1–5 |
| `category` | String \| null | Enum: `Product Issue`, `Service Issue`, `Payment Issue`, `General Feedback`, `null` |
| `priority` | String \| null | Enum: `Low`, `Medium`, `High`, `null` |
| `sentiment` | String \| null | Enum: `Positive`, `Negative`, `Neutral`, `null` |
| `status` | String | Enum: `Pending Analysis`, `Pending`, `In Progress`, `Resolved`, `Rejected` |
| `ai_summary` | String \| null | Concise 1-sentence summary |
| `ai_suggested_action` | String \| null | Recommended admin follow-up |
| `ai_keywords` | String[] | Extracted keywords |
| `ai_reason` | String \| null | Classification justification |
| `ai_provider` | String \| null | `gemini` or `mock` |
| `analysis_status` | String | Enum: `Pending`, `Processing`, `Completed`, `Failed` |
| `analysis_attempts` | Number | Total classification attempts |
| `analysis_error` | String \| null | Sanitized internal failure detail (admin-only) |
| `analyzed_at` | Date \| null | Completion timestamp |
| `idempotency_key` | String | Optional; unique partial index (`$type: "string"`) |
| `request_hash` | String \| null | SHA-256 hash of canonical submission payload |
| `status_history` | Subdoc[] | `{ previous_status, new_status, updated_by, updated_at, note }` |
| `admin_notes` | Subdoc[] | `{ _id, content, created_by, created_at }` (admin-only) |
| `resolved_at` | Date \| null | Timestamp when resolved |
| `is_demo` | Boolean | Marks records created via `seedDemo.js` |
| `created_at` | Date | Automatic creation timestamp |
| `updated_at` | Date | Automatic update timestamp |

### Indexes on `feedback`
- `{ reference_id: 1 }` (unique)
- `{ idempotency_key: 1 }` (unique, partialFilterExpression: `{ idempotency_key: { $type: "string" } }`)
- `{ category: 1 }`, `{ priority: 1 }`, `{ status: 1 }`, `{ sentiment: 1 }`, `{ created_at: -1 }`
- Compound: `{ priority: 1, status: 1, created_at: 1 }`
- Compound: `{ category: 1, priority: 1, created_at: -1 }`
- Compound: `{ analysis_status: 1, status: 1, created_at: -1 }`

## Collection: `administrators`

| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `name` | String | Required, 2–100 chars |
| `email` | String | Required, unique, lowercase |
| `password_hash` | String | bcrypt hash (12 rounds), `select: false` |
| `role` | String | Enum: `admin` |
| `is_active` | Boolean | Default `true` |
| `last_login_at` | Date \| null | Last sign-in timestamp |
| `created_at` | Date | Automatic creation timestamp |
| `updated_at` | Date | Automatic update timestamp |

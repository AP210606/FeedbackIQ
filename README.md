# FeedbackIQ — AI-Powered Customer Feedback Management & Intelligence Platform

FeedbackIQ is a production-ready, full-stack customer feedback management system built with React, Node.js, Express, MongoDB/Mongoose, and server-side Google Gemini AI classification (plus a dynamic zero-key mock engine).

## Features

### Public Customer Experience
- **Landing page** explaining FeedbackIQ workflows, classification dimensions, and safeguards.
- **Feedback submission form** with interactive 1–5 star rating, description character counter, client & server Zod validation, duplicate click guard, and `Idempotency-Key` protection.
- **Confirmation screen** displaying the unique reference ID (`FIQ-YYMM-XXXXXX`), submission date, initial status, and one-click tracking link.
- **Privacy-safe status tracking** requiring both reference ID and email address. Internal notes, customer emails, and AI error details are never exposed publicly.

## 🌐 Live Demo

FeedbackIQ is deployed and available for live demonstration.

- [Live Application](https://feedbackiq-production-fa159ace.up.railway.app/)
- [Admin Dashboard](https://feedbackiq-production-fa159ace.up.railway.app/admin)
- [API Documentation (Swagger)](https://feedbackiq-production-fa159ace.up.railway.app/api/docs)
 
### Admin Console
- **Protected authentication** with bcrypt password hashing, JWT tokens in HTTP-only cookies, CSRF checks, login rate limiting, and zero public admin registration.
- **One-time first-run admin setup** automatically locks once an admin exists or when `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables are configured.
- **Operations Overview** with 8 real-time MongoDB-derived KPI cards, unresolved high-priority panel, recent submissions table, and 6 interactive Recharts visualizations.
- **Feedback Management Table** with debounced server-side search, category/priority/sentiment/status/rating/date filters synced to URL query parameters, sorting, pagination, quick status updates, AI retry, deletion confirmation modal, and formula-safe CSV export.
- **High Priority Queue** sorted oldest unresolved first with elapsed time and AI suggested actions.
- **Feedback Detail Page** clearly separating original customer input from AI-generated intelligence, controlled status transitions, status history timeline, and private internal administrator notes.
- **Analytics & Reports** powered by MongoDB aggregation pipelines (`today`, `7d`, `30d`, `90d`, `all`, `custom`) plus CSV exports hardened against spreadsheet formula injection.
- **Light & Dark Mode** toggle persisted as a UI preference.

## AI Classification Engine

Set `AI_PROVIDER` in your server environment:
- `mock` (default): Dynamic keyword, phrase, and severity scoring engine requiring no external API key.
- `gemini`: Server-side `@google/genai` SDK using the Interactions API (`ai.interactions.create`) with strict JSON schema output, `store: false`, prompt-injection delimiters, Zod enum validation, timeout control, and bounded exponential backoff retries for transient failures.

If classification fails, valid customer feedback is **always stored safely in MongoDB** with `status: "Pending Analysis"`, `analysis_status: "Failed"`, and nullable classification fields so an administrator can retry later without overwriting subsequent manual status changes.

## Project Structure

```text
├── backend/
│   ├── src/
│   │   ├── config/          # constants, env validation, MongoDB/Mongoose connection
│   │   ├── controllers/     # auth, feedback, analytics aggregation controllers
│   │   ├── docs/            # OpenAPI 3.0 Swagger specification
│   │   ├── middleware/      # JWT cookie/Bearer auth, rate limits, CSRF, error handler
│   │   ├── models/          # Feedback & Administrator Mongoose schemas & indexes
│   │   ├── routes/          # auth, feedback, analytics REST routes
│   │   ├── services/ai/     # gemini.service.js, mock.service.js, classification.service.js
│   │   ├── utils/           # security helpers, csv sanitizer, logger, errors
│   │   ├── validators/      # Zod request & AI output schemas
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # Standalone backend entrypoint (Railway/Docker)
│   ├── scripts/
│   │   ├── seedAdmin.js     # Secure env-driven administrator creator
│   │   └── seedDemo.js      # Optional 28-record demo data seeder
│   ├── tests/
│   │   └── feedbackiq.test.js
│   └── .env.example
├── src/                     # React + Vite + Tailwind frontend
│   ├── components/          # common UI & Recharts visualizations
│   ├── context/             # AuthContext & ThemeContext
│   ├── layouts/             # PublicLayout & AdminLayout
│   ├── pages/               # Landing, Submit, Track, Login, Admin Console pages
│   ├── services/            # Axios client
│   └── utils/               # formatting & download helpers
├── postman/                 # Importable Postman collection & environment
├── Dockerfile
├── docker-compose.yml
├── vercel.json
└── server.ts                # Unified Express + Vite dev/prod server
```

## Quick Start (Windows PowerShell / macOS / Linux)

```powershell
# 1. Install dependencies
npm install

# 2. Configure environment variables
Copy-Item .env.example .env

# 3. Generate a strong JWT secret
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 4. Run full-stack development server (port 3000)
npm run dev
```

When `MONGODB_URI` is empty in local preview mode, FeedbackIQ automatically boots an embedded real MongoDB engine (`mongodb-memory-server`) so Mongoose schemas, indexes, partial unique constraints, and aggregation pipelines run out of the box. For persistent production storage, set `MONGODB_URI` to your MongoDB Atlas or local MongoDB connection string.

### Seeding Admin & Optional Demo Data

```powershell
# Create initial admin using ADMIN_EMAIL and ADMIN_PASSWORD from .env
npm run seed:admin

# Optional: populate 28 demonstration feedback records (never auto-runs in production)
npm run seed:demo
```

### Automated Tests & Production Build

```powershell
# Run 26-case backend API & AI test suite against isolated test MongoDB
npm test

# Type-check & build production frontend
npm run lint
npm run build
```

## API Documentation

- Interactive Swagger / OpenAPI docs: `GET /api/docs`
- Raw OpenAPI JSON spec: `GET /api/docs.json`
- Postman files: `postman/FeedbackIQ.postman_collection.json` and `postman/FeedbackIQ.postman_environment.json`

## Key REST Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health & MongoDB status |
| `POST` | `/api/feedback` | Public | Submit feedback (`Idempotency-Key` supported) |
| `POST` | `/api/feedback/track` | Public | Privacy-safe tracking (`reference_id` + `email`) |
| `POST` | `/api/auth/login` | Public | Admin sign-in (rate limited) |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Admin | Current admin profile & active AI mode |
| `GET` | `/api/feedback` | Admin | Search, filter, sort, paginate |
| `GET` | `/api/feedback/high-priority` | Admin | Unresolved urgent queue (oldest first) |
| `GET` | `/api/feedback/export` | Admin | Formula-safe CSV export |
| `GET` | `/api/feedback/:id` | Admin | Single feedback details |
| `PATCH` | `/api/feedback/:id/status` | Admin | Controlled status transition + history |
| `POST` | `/api/feedback/:id/notes` | Admin | Add private internal admin note |
| `POST` | `/api/feedback/:id/retry-analysis` | Admin | Retry failed AI analysis |
| `DELETE` | `/api/feedback/:id` | Admin | Delete feedback record |
| `GET` | `/api/analytics` | Admin | MongoDB aggregation metrics & trends |

## Deployment

- **Frontend (Vercel)**: Deploy with `vercel.json` (SPA fallback enabled) and set `VITE_API_BASE_URL` to your backend `/api` URL.
- **Backend (Railway / Render)**: Run `node backend/src/server.js` with `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `FRONTEND_URL`.
- **Docker Compose**: Run `docker compose up --build` with a `.env` file containing `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

# BriefLoop Production Backend

Production-grade PostgreSQL + Prisma + Express + TypeScript backend for **BriefLoop** (Team Rasmalai).

Transforms BriefLoop into a persistent, multi-user two-sided marketplace and project delivery platform supporting both **BUILDER** and **CLIENT** roles on single or multi-role accounts.

---

## 1. Architecture Overview

```text
backend/
  prisma/
    schema.prisma          # Normalized PostgreSQL relational schema (20+ models)
    migrations/            # Versioned Prisma SQL migrations
    seed.ts                # Development-only demo & marketplace seed
  src/
    config/
      env.ts               # Zod-validated environment configuration
      database.ts          # Prisma client singleton & lifecycle hooks
      logger.ts            # Pino structured logger with sensitive field redaction
    engine/                # Deterministic EN/HI/Hinglish Brief Extraction & Classifier
    middleware/
      authenticate.ts      # JWT + active RefreshSession verification
      authorize.ts         # Server-side role guards (BUILDER / CLIENT)
      csrf.ts              # Double-submit CSRF protection for cookie mutations
      errorHandler.ts      # Centralized sanitized API error responses
      rateLimiter.ts       # IP & endpoint rate limiting
      validate.ts          # Zod request validation (params, query, body)
    modules/
      auth/                # Argon2id registration, login, rotating refresh tokens, role switching
      users/               # Account endpoints
      builders/            # Builder profile, portfolio, services, availability, publish controls
      clients/             # Client profile, privacy controls, saved builders, comparison
      discovery/           # Fair Skill-First Builder Discovery Engine
      projects/            # Projects, requirements, brief freeze, milestones, updates, chat, feedback, previews
      requests/            # Client-to-builder project request lifecycle
      invitations/         # Secure SHA-256 invite tokens, acceptance, revocation
      ratings/             # Authoritative Build Rating & analytics APIs
      media/               # S3-compatible & signed-URL media storage
      notifications/       # Persistent notifications + authenticated SSE stream
      dashboard/           # Aggregated builder & client dashboard endpoints
      migration/           # Explicit non-destructive IndexedDB import endpoint
    services/
      ratingEngine.ts      # Elo-inspired Build Rating Engine + overdue reconciliation job
      projectService.ts    # Project bundle serialization & transactional creation
      discoveryService.ts  # Fair discovery scoring & deterministic pagination
      notificationService.ts
      realtimeHub.ts       # Authenticated SSE event hub
      uploadService.ts     # File validation + S3/local storage + HMAC signed URLs
    docs/
      openapi.ts           # OpenAPI 3.0 spec served via Swagger UI at /api/v1/docs
    routes/index.ts
    app.ts
    server.ts
  tests/
    unit/
    integration/
```

---

## 2. Database Relationship Diagram

```mermaid
erDiagram
  User ||--o{ RefreshSession : has
  User ||--o| BuilderProfile : owns
  User ||--o| ClientProfile : owns
  User ||--o{ Project : builds
  User ||--o{ ProjectMember : joins
  User ||--o{ BuildRatingTransaction : earns
  User ||--o{ Notification : receives
  BuilderProfile ||--o{ BuilderService : offers
  BuilderProfile ||--o{ PortfolioProject : showcases
  Project ||--o{ ProjectRequirement : contains
  Project ||--o{ OpenItem : tracks
  Project ||--o{ BriefVersion : freezes
  Project ||--o{ Milestone : sequences
  Project ||--o{ DailyUpdate : logs
  DailyUpdate ||--o{ DailyUpdateReaction : receives
  Project ||--o{ Message : hosts
  Project ||--o{ Feedback : collects
  Project ||--o{ ProjectInvitation : issues
  ProjectRequest }o--|| User : client_and_builder
  ProjectRequest |o--o| Project : converts_to
  SavedBuilder }o--|| User : client
  SavedBuilder }o--|| BuilderProfile : builder
```

---

## 3. Build Rating Engine Mathematics

Preserved directly from `client/src/api/buildScore.ts` and enforced authoritatively on the server inside PostgreSQL row-locked transactions (`SELECT ... FOR UPDATE` on `users` + unique `event_key` idempotency):

- **Baseline**: Initial rating `1000 BR`, minimum floor `100 BR`, `K = 36`, `eloScale = 400`.
- **Weight Multipliers (`W`)**:
  - `Light`: `0.75`
  - `Medium`: `1.00`
  - `Heavy`: `1.35`
  - `Critical`: `1.75`
- **Normalized Execution Performance (`P`)**:
  - Declared factor weights: Deadline `50%`, Daily Updates `30%`, Project Impact Calibration `20%`.
  - To avoid double-counting project complexity, `P` is normalized from execution factors (`deadlineWeight = 0.5`, `updatesWeight = 0.3`):
    $$P = \frac{0.5 \cdot \text{deadlineScore} + 0.3 \cdot \text{updateScore}}{0.8}$$
  - Project complexity is applied strictly once via the `W` multiplier.
- **Expected Baseline (`E`)**:
  $$E = \frac{1}{1 + 10^{(1000 - \text{OldRating}) / 400}}$$
- **Rating Update**:
  $$\text{NewRating} = \max\left(100,\ \text{round}(\text{OldRating} + K \cdot W \cdot (P - E))\right)$$
- **Safeguards**:
  - Rushed delivery with incomplete milestones is gated by `deliverablesCompletedRatio`.
  - Daily updates award at most **1 credit per working day** (duplicates on the same day do not stack).
  - Approved deadline extensions, marked off-days, paused projects, and cancelled projects are never penalized.

---

## 4. PostgreSQL Setup & Migrations

1. Ensure PostgreSQL 16+ is running and create databases:
   ```bash
   createdb briefloop
   createdb briefloop_test
   ```
2. Copy environment config:
   ```bash
   cp .env.example .env
   ```
   Update `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MEDIA_SIGNING_SECRET`, and `CORS_ORIGINS`.
3. Install dependencies & apply Prisma migrations:
   ```bash
   npm install
   npx prisma migrate deploy
   npx prisma generate
   ```
4. *(Development only)* Seed demo accounts (`builder@demo.briefloop` / `demo12345`, `client@demo.briefloop` / `demo12345`), 6 diverse marketplace builders (650–1410 BR), sample projects, and sample requests:
   ```bash
   npm run prisma:seed
   ```
   > **Production Note**: Never run `prisma:seed` or set `ENABLE_DEV_DEMO_LOGIN=true` in production.

---

## 5. Running Locally & Connecting Frontend

Start the backend API server (default `http://localhost:4000`):
```bash
cd BriefLoop/backend
npm run dev
```

Verify health & interactive Swagger/OpenAPI docs:
- Health: `GET http://localhost:4000/health` and `GET http://localhost:4000/api/v1/health`
- Swagger UI: `http://localhost:4000/api/v1/docs`
- OpenAPI JSON: `http://localhost:4000/api/v1/docs.json`

Connect the React frontend (`BriefLoop/client`):
1. Create `BriefLoop/client/.env`:
   ```env
   VITE_API_MODE=http
   VITE_API_BASE_URL=http://localhost:4000/api/v1
   VITE_DEMO_MODE=false
   ```
2. Start the frontend:
   ```bash
   cd BriefLoop/client
   npm run dev
   ```
   To switch back to zero-backend IndexedDB demo mode at any time, set `VITE_API_MODE=local` (the default).

---

## 6. Testing

Run backend unit + PostgreSQL integration tests:
```bash
cd BriefLoop/backend
npm run test:unit       # Rating engine regression tests
npm test                # Full unit + integration suite against briefloop_test
npm run typecheck       # TypeScript strict check
npm run build           # Compile dist/
```

Run frontend unit & engine tests:
```bash
cd BriefLoop/client
npm test
npm run build
```

---

## 7. Production Deployment Checklist

- Set `NODE_ENV=production` and `ENABLE_DEV_DEMO_LOGIN=false`.
- Set `TRUST_PROXY=true` when deployed behind Nginx, Cloudflare, AWS ALB, Render, or Railway.
- Set `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` (if frontend and backend are on different domains) or `lax` (same root domain).
- Configure `CORS_ORIGINS` with exact production frontend origins (no wildcards).
- Configure `STORAGE_DRIVER=s3` with S3/R2/MinIO bucket & credentials so uploads persist outside ephemeral container filesystems.
- Run `npm run prisma:migrate:deploy && npm run build && npm start`.

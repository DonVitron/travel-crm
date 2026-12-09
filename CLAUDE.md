# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Travel CRM** - A monorepo containing three applications:
- `apps/crm-backend` - NestJS API (port 3001) with TypeORM/MySQL
- `apps/crm-frontend` - Next.js 16 admin dashboard (port 3000)
- `apps/web` - Next.js 16 public website (port 3002)

**Tech Stack**: TypeScript, NestJS 12, Next.js 16, React 19, Tailwind 4, TypeORM, MySQL, Vitest

---

## Common Commands

### Root (Monorepo)
```bash
npm run dev              # Start all three apps concurrently
npm run dev:backend      # CRM Backend only (port 3001)
npm run dev:frontend     # CRM Frontend only (port 3000)
npm run dev:web          # Public Website only (port 3002)
npm run build            # Build all workspaces
npm run lint             # Lint all workspaces
npm run test             # Run tests in all workspaces
npm run db:migrate       # Run backend migrations
npm run db:seed          # Seed backend database
npm run db:studio        # Open database studio
```

### CRM Backend (`apps/crm-backend`)
```bash
npm run start:dev        # Development with hot reload
npm run build            # Production build
npm run start:prod       # Run production build
npm run lint             # oxlint (type-aware)
npm run format           # prettier
npm run test             # vitest unit tests
npm run test:watch       # vitest watch mode
npm run test:cov         # vitest with coverage
npm run test:e2e         # vitest e2e tests
npm run migration:run    # Run TypeORM migrations (builds first)
npm run migration:show   # Show migration status
npm run seed:dev         # Seed dev database (tsx scripts/seed-dev.ts)
```

### CRM Frontend (`apps/crm-frontend`)
```bash
npm run dev              # Next.js dev server (Turbopack)
npm run build            # Next.js production build
npm run start            # Run production build
npm run lint             # ESLint (Next.js config)
```

### Website (`apps/web`)
```bash
npm run dev              # Next.js dev server on port 3002
npm run build            # Next.js production build
npm run start            # Run production build on port 3002
npm run lint             # ESLint (Next.js config)
```

---

## Architecture

### CRM Backend (NestJS)

**Modules**:
- `AuthModule` - JWT authentication, API key guard, roles (admin/manager/agent)
- `LeadsModule` - Core CRM: leads, lead pool, flight options, assignments, activity log
- `ClientsModule` - Client management (admin only)
- `UsersModule` - User management
- `AirlinesModule` - Airline data
- `SettingsModule` - Application settings

**Key Guards**:
- `JwtAuthGuard` - Validates JWT from Authorization header
- `ApiKeyGuard` - Validates `X-Api-Key` against `INTAKE_API_KEY` (website intake)
- `RolesGuard` - Role-based access (`@Roles('admin')`)
- `AdminOrManagerGuard` - Admin or manager access

**Lead Status Flow**:
```
Pool (unassigned) → Active (claimed) → Working → Quoted → Closed/Sold
```
- `GET /lead-pool` - Unclaimed leads any agent can claim
- `POST /leads/:id/claim` - Agent claims lead
- `PATCH /leads/:id` - Update workflow status
- `GET /leads/stale` - Admin: leads untouched >24h

**Public Intake Endpoint**:
- `POST /leads/public` - Website flight requests
- Auth: `X-Api-Key` header (validated by `ApiKeyGuard`)
- Idempotency: `Idempotency-Key` header (format: `web-{base36timestamp}-{random8}`)
- Creates lead with `source='website'`, unassigned (goes to pool)
- Client deduplication by email/phone
- Returns `{ success, leadId, leadReference, message }`

**Database**:
- TypeORM with MySQL
- Migrations in `src/database/migrations/`
- Safety guard: migrations refuse to run unless `DB_DATABASE` ends with `_dev` or `ALLOW_NON_DEV_DB=true`
- Entities auto-loaded via `autoLoadEntities: true`

**CORS**: Configurable via `CORS_ORIGINS` env (comma-separated), defaults to `http://localhost:3000`

### CRM Frontend (Next.js 16)

**Pages** (`src/app/`):
- `/` - Dashboard (`CrmDashboard.tsx`)
- `/leads/pool` - Lead Pool (`LeadPool.tsx`)
- `/leads/active` - Active Leads (`ActiveLeadsView.tsx`)
- `/leads/sold` - Sold Leads (`SoldLeadsView.tsx`)
- `/leads/closed` - Closed Leads (`ClosedLeadsView.tsx`)
- `/leads/new` - Create Lead (`CreateLeadForm.tsx`)
- `/settings/users` - User Management (`UsersManagement.tsx`)

**Key Features**:
- Lead status views separated (Pool, Active, Sold, Closed)
- Flight options management with quote preview/email
- Assignment history & activity timeline
- Admin-only user/customer management
- Tailwind 4 with CSS variables
- Airport autocomplete for flight segments

### Website (Next.js 16)

**Pages** (`src/app/`):
- `/` - Home
- `/services` - Services
- `/about` - About
- `/contact` - Contact
- `/flights/request` - Flight Quote Request (3-step form)
- `/flights/request/thank-you` - Confirmation
- `/privacy` - Privacy Policy
- `/terms` - Terms

**Flight Request Form** (`src/app/flights/request/page.tsx`):
- Step 1: Contact (name, email, phone, notes)
- Step 2: Flight Details (trip type, segments with origin/destination autocomplete, dates, passengers, cabin class)
- Consent checkbox + Privacy Policy link
- Zod validation matching backend schemas exactly
- Spam protection: honeypot + minimum-time-to-submit

**No database** — the website is stateless. It calls the CRM backend only through server route handlers (`src/app/api/...`) using server-only env vars (`CRM_API_URL`, `CRM_API_KEY`). All persistent data lives in the single CRM backend database.

**Server-side Booking Proxy** (`src/app/api/booking/[token]/route.ts`):
- GET/POST proxy to CRM `GET/POST /public/bookings/:token` with `X-Api-Key: CRM_API_KEY`
- POST adds an `Idempotency-Key` header (`web-{base36timestamp}-{random8}`)
- Transforms CRM responses into a three-state model: `open` / `completed` / `expired`

---

## Environment Variables

### CRM Backend (`.env`)
```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=
DB_DATABASE=travel_crm_dev
JWT_SECRET=your-secret
INTAKE_API_KEY=dev-intake-key-change-in-production
CORS_ORIGINS=http://localhost:3000,http://localhost:3002
WEB_URL=http://localhost:3002
STORE_RAW_CARD=false
STORE_CVV=false
CARD_ENCRYPTION_KEY=
```

### Website (`.env.local`)
```env
# Public (exposed to browser)
NEXT_PUBLIC_CRM_API_URL=http://localhost:3001
NEXT_PUBLIC_INTAKE_API_KEY=dev-intake-key-change-in-production
NEXT_PUBLIC_SITE_URL=http://localhost:3002
# Server-only (used by API route handlers, never exposed to browser)
CRM_API_URL=http://localhost:3001
CRM_API_KEY=dev-intake-key-change-in-production   # must match INTAKE_API_KEY in backend .env
```
The website has **no database of its own** — it uses the same MySQL database as the CRM backend, accessed only via the backend API.


Always ensure you are in the monorepo root directory before executing any `cd` or `npm` commands.
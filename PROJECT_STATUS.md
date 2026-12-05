# Travel CRM - Project Status

**Last updated:** 2026-12-04  
**Branch:** main  
**Monorepo structure:** `apps/crm-backend`, `apps/crm-frontend`, `apps/web`

---

## ✅ Completed Phases (CRM Backend - Original Phases 1-6)

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Unify Lead Status Model | ✅ Done |
| 2 | Lead Pool "Take Lead" for Agents | ✅ Done |
| 3 | Verify Assignment History & Activity Timeline | ✅ Done |
| 4 | Lead Status Views Separation | ✅ Done |
| 5 | Admin-only Customer Management UI | ✅ Done |
| 6 | Flight Options Management | ✅ Done |

**Memory files:** `memory/phase-1-complete.md` through `phase-6-complete.md`

---

## 🔄 Website Integration (Original Task Phases 0-5)

### Phase 0 - Plan & Monorepo Setup
- [x] Monorepo restructure: `apps/crm-backend`, `apps/crm-frontend`, `apps/web`
- [x] npm workspaces configured
- [x] Root scripts: `dev:crm`, `dev:web`, `dev:all`
- [x] CRM backend CORS configurable via `CORS_ORIGINS` env
- [x] DB safety guard: migrations refuse to run unless `DB_DATABASE` ends with `_dev` or `ALLOW_NON_DEV_DB=true`
- [x] Dev seed script: `npm run seed:dev-admin` (creates test admin + agents)

### Phase 1 - CRM Public Intake Endpoint
- [x] `POST /leads/public` endpoint (not `/public/leads` - route is under `/leads`)
- [x] `ApiKeyGuard` validates `X-Api-Key` against `INTAKE_API_KEY` env (fail closed)
- [x] Rate limiting via `@nestjs/throttler` on public route
- [x] Reuses validation from `lead-fields.ts` (customer + flightDetails)
- [x] Creates lead with `source='website'`, unassigned (Lead Pool)
- [x] Client deduplication by email/phone
- [x] Activity log entry: "Lead created from website request"
- [x] Idempotency via `Idempotency-Key` header (format: `web-{base36timestamp}-{random}`)
- [x] Response: `{ success: true, leadId, leadReference, message }`

### Phase 2 - Public Website (`apps/web`, port 3002)
- [x] Next.js 16 + React 19 + Tailwind 4 (CSS variables)
- [x] Pages: Home, Services, About, Contact, Request Flight Quote, Thank You, Privacy, Terms
- [x] Brand: "Business Sky" - premium, calm, trustworthy design
- [x] **Flight Request Form** (3 steps, Contact Preferences removed per user request):
  - Step 1: Contact (name, email, phone, notes)
  - Step 2: Flight Details (trip type, segments with origin/destination autocomplete, dates, passengers, cabin class)
  - Consent checkbox + Privacy Policy link
- [x] Airport autocomplete: copied CRM frontend data + `FlightLocationPicker` logic
- [x] Client + server validation (Zod schemas matching backend exactly)
- [x] Spam protection: honeypot + minimum-time-to-submit
- [x] Server-side submit handler:
  - Validates → stores in website DB (`form_submissions`) → calls CRM `POST /leads/public` with API key + idempotency key → stores result → shows confirmation with reference number
  - If CRM down: keeps submission `pending`/`failed`, shows friendly message, provides retry
- [x] Website DB: `mysql2` with versioned migrations, `_dev` safety guard

### Phase 3 - Integration Fixes (This Conversation)
| Issue | Fix |
|-------|-----|
| 401 Unauthorized | Removed class-level `@UseGuards(JwtAuthGuard)` from `LeadsController`, added per-route |
| 400 Bad Request (schema mismatch) | Aligned website Zod schemas to backend `LeadFlightSegment` (removed `travelType`, `returnDate`, `airlineCode`, `flightNumber`, `fareBasis` from segment; moved `cabinClass` to `flightDetails` level) |
| `@Header('Idempotency-Key')` decorator error | Read header manually: `req.headers['idempotency-key']` |
| Port conflict (both on 3000) | Website on 3002, CRM frontend on 3000 |
| CORS error | Added `localhost:3002` to `CORS_ORIGINS` |
| Idempotency key regex mismatch | Fixed regex: `^web-[a-z0-9]+-[a-z0-9]{8,}$` (accepts base36 timestamp) |
| FK constraint: `client_contacts.created_by` | Changed from `'system'` to `'1'` (valid user ID) |
| FK constraint: `lead_activity_log.user_id` | Changed from `'0'` to `'1'` |
| Response format mismatch | Backend returns `{success, leadId, leadReference, message}` |

### Phase 4 - Local E2E Test
- [ ] **Pending** - Manual test by user
- Test: Submit form on `localhost:3002` → lead appears in Lead Pool on `localhost:3000` with `source="website"`, correct flight details, unassigned
- Test failure paths: wrong API key, CRM down, duplicate submit, invalid input, honeypot

### Phase 5 - Deployment Guide
- [ ] **Pending** - Write `docs/DEPLOYMENT.md`

---

## 🔧 Key Files Modified

### CRM Backend (`apps/crm-backend`)
| File | Purpose |
|------|---------|
| `src/leads/leads.controller.ts` | Public endpoint `/leads/public` with `ApiKeyGuard`, per-route `JwtAuthGuard` |
| `src/leads/leads.service.ts` | `createFromPublicIntake()` with idempotency, dedupe, FK fixes, response format |
| `src/leads/lead-fields.ts` | Shared validation types (`LeadFlightSegment`, `LeadFlightDetails`, `LeadFieldsBody`) |
| `src/auth/api-key.guard.ts` | Validates `X-Api-Key` against `INTAKE_API_KEY` |
| `src/main.ts` | CORS from `CORS_ORIGINS` env |
| `.env` | `INTAKE_API_KEY=dev-intake-key-change-in-production`, `CORS_ORIGINS=http://localhost:3000,http://localhost:3002` |

### Website (`apps/web`)
| File | Purpose |
|------|---------|
| `src/lib/validation.ts` | Zod schemas matching backend exactly |
| `src/lib/api.ts` | `submitFlightRequest()` with idempotency key generation |
| `src/app/flights/request/page.tsx` | 3-step flight request form |
| `src/app/api/flights/request/route.ts` | Server-side submit handler with website DB persistence |
| `.env.local` | `NEXT_PUBLIC_INTAKE_API_KEY=dev-intake-key-change-in-production`, `NEXT_PUBLIC_CRM_API_URL=http://localhost:3001` |

---

## 🚀 How to Run & Test

```bash
# Terminal 1: CRM Backend (port 3001)
cd apps/crm-backend && npm run start:dev

# Terminal 2: CRM Frontend (port 3000)
cd apps/crm-frontend && npm run dev

# Terminal 3: Website (port 3002)
cd apps/web && npm run dev
```

**Test flow:**
1. Open `http://localhost:3002/flights/request`
2. Fill and submit form
3. Check `http://localhost:3000/leads/pool` - lead should appear with `source="website"`

**Expected backend logs on success:**
```
[ApiKeyGuard] Expected: dev-intake... Received: dev-intake...
[createPublic] Received body: { customerName, customerEmail, customerPhone, flightDetails, ... }
```

---

## 📋 Next Steps

1. **User tests manually** - confirm end-to-end works
2. **Phase 4** - Document test checklist + automated tests
3. **Phase 5** - Write `docs/DEPLOYMENT.md` for shared hosting (cPanel/Passenger)

---

## ⚠️ Important Notes

- **Never** run migrations against production CRM DB without `ALLOW_NON_DEV_DB=true`
- CRM backend `.env` points to `_crm_dev` database (user manages credentials)
- Website `.env` points to `_web` database (separate from CRM)
- API keys: `INTAKE_API_KEY` (backend) = `NEXT_PUBLIC_INTAKE_API_KEY` (website)
- Idempotency key format: `web-{base36timestamp}-{random8}` (e.g., `web-mx8u4ilx-atyxaab8`)
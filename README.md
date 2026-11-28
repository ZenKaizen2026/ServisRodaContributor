# ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops

> **STACK 2026 by GDGoC ITB (Case 2: Stronger Communities and Everyday Services)**  
> **Team:** `LumenGnosis-Team` · **Backend Release:** **MVP v1 (`QA LOLOS` · Gate 2 Approved)** · **Zero AI APIs**

ServisRoda is a lightweight queue-tracking, workshop board, and transparent cost-approval backend built for small independent motorcycle repair shops (*bengkel motor mandiri*). Customers track service progress and approve or reject additional repair costs via a zero-install `/track/[token]` link shared over `wa.me` click-to-chat, while mechanics manage daily queues in `< 30 seconds` on a persistent workshop session.

---

## 1. Architecture & Security Highlights

- **Runtime & Type Safety:** Next.js 16 App Router (`next@16.4.6`, `src/proxy.ts` session refresh) + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), Zod schema validation (`backend/src/contracts/`), and OpenAPI 3.1 (`docs/openapi.yaml`).
- **Ports & Adapters Isolation (`src/contracts/ports.ts`):** Pure domain modules (`tickets`, `approvals`, `notifications`, `realtime`) depend only on port interfaces (`StaffAuthPort`, `TicketRepoPort`, `ApprovalRpcPort`, `WaLinkBuilderPort`, `RealtimePublisherPort`, `RateLimiterPort`), wired to concrete Supabase adapters in `src/server/container.ts` via `src/instrumentation.ts`.
- **Database & Strict RLS (Supabase PostgreSQL 15+):**
  - `REVOKE ALL` baseline on `public` tables: **`anon` has zero direct table access** across all 8 tables (`workshops`, `workshop_members`, `mechanics`, `service_tickets`, `ticket_items`, `cost_approvals`, `status_logs`, `service_reminders`).
  - Explicit `queue_date` (`Asia/Jakarta` / WIB) + `pg_advisory_xact_lock` atomic daily queue numbering.
  - Database-enforced immutability triggers: `status_logs` is strict **append-only** (no `UPDATE`/`DELETE`), terminal `cost_approvals` (`approved`/`rejected`) are **immutable**, and `ticket_items` inserts are blocked (`409 TICKET_LOCKED`) on terminal tickets.
  - Persistent staff authentication (`@supabase/ssr`, 30-day HTTP-only session cookie) verified server-side strictly with `getUser()`/`getClaims()` (zero `getSession()` usage).
- **7-State FSM & Anti-Bypass Concurrency:**
  - Validated in both domain FSM (`src/server/modules/tickets/state-machine.ts`) and PostgreSQL `BEFORE UPDATE` trigger.
  - Optimistic concurrency guard via `expected_current_status` (`409 STALE_TICKET_STATE`) and intake deduplication via `X-Idempotency-Key` (`409 IDEMPOTENCY_KEY_REUSED`).
  - Blocks manual bypass out of `MENUNGGU_APPROVAL_BIAYA` while a `pending` approval exists (`409 PENDING_APPROVAL_UNRESOLVED`).
- **2 ACID RPCs (`private` schema, `service_role`-only):**
  - `private.create_cost_approval_atomic` and `private.decide_cost_approval_atomic` use `SELECT ... FOR UPDATE` row locks for atomic `cost_approvals` + `service_tickets` + `status_logs` updates, anti-IDOR `404`, `409 APPROVAL_ALREADY_DECIDED`, and **Anti-Silent Approval** (never auto-approves on timeout).
- **Private Receive-Only Realtime Broadcast:**
  - Channels `workshop:<workshop_id>` and `ticket:<tracking_token>` enforce `{ config: { private: true } }` with **`SELECT`-only** RLS policies on `realtime.messages` (preventing client broadcast spoofing).
  - Server publishes sanitized payloads (`BroadcastEventSchema.strict()`) with **zero raw PII** (`customer_whatsapp` is never exposed in public endpoints, broadcast payloads, or server error logs).
- **WhatsApp Click-to-Chat (`wa.me`):** Indonesian E.164 phone normalization (`08xx` / `+628xx` → `628xx`) and URL-encoded message templates via `WaLinkBuilderPort`.
- **Zero AI APIs:** No LLM, OCR camera, voice AI, or sentiment analysis APIs exist anywhere in the codebase or contracts.

---

## 2. Scope & Honesty Matrix (STACK 2026)

### `[IMPLEMENTED / MVP v1]`
Verified on `main` and passed independent Fresh-Context QA (`docs/QA_REPORT.md` — Verdict: **`LOLOS`**):

| Component / Endpoint | Access | Description |
|---|---|---|
| `GET /api/health` | Public | Runtime and Supabase database connectivity health check |
| `POST /api/auth/login` | Public | Persistent staff/mechanic login (`@supabase/ssr` 30-day cookie, rate-limited) |
| `POST /api/auth/logout` | Staff (Auth) | Server-side session revocation and cookie cleanup |
| `POST /api/tickets` | Staff (Auth) | `<30s` intake, WIB daily atomic queue number, `X-Idempotency-Key`, `wa_link` |
| `GET /api/tickets` | Staff (Auth) | Workshop board list (defaults to today WIB, filters `?status=`, `?date=`, `?plate=`) |
| `GET /api/tickets/[id]` | Staff (Auth) | Full staff ticket detail (`items`, `approvals`, `timeline`, `wa_link`) |
| `PATCH /api/tickets/[id]/status` | Staff (Auth) | 7-state FSM transition, `expected_current_status`, anti-bypass guard, broadcast |
| `POST /api/tickets/[id]/items` | Staff (Auth) | Add service/sparepart line item (`409 TICKET_LOCKED` on terminal tickets) |
| `POST /api/tickets/[id]/approvals` | Staff (Auth) | Atomic cost-approval request (`private.create_cost_approval_atomic`) + `approval_url` & `wa_link` |
| `GET /api/public/track/[token]` | Public (Token) | Zero-install customer tracker (`license_plate_masked`, zero `customer_whatsapp`, rate-limited) |
| `POST /api/public/track/[token]/approvals/[approvalId]` | Public (Token) | Atomic 1-time customer decision (`approved` / `rejected`, anti-IDOR `404`, rate-limited) |
| `supabase/seed.sql` | Local DB | Synthetic demo dataset across all 6 active lifecycle statuses (zero real PII) |
| `src/shared/api-client/` | Shared SDK | Typed API client (`mock` and `live` modes) + deterministic mock store for Frontend |

### `[PLANNED / SEMIFINAL-FINAL]`
Schema/contracts prepared; scheduled for **Improvement Phase (`T12`, 7–16 Dec 2026)** toward Final Day (19 Dec 2026):
- **US-05 (`GET /api/dashboard/summary`):** Daily WIB workshop summary (ticket counts per status + total approved additional costs).
- **US-06 (`GET /api/history?license_plate=`):** Historical service search by license plate for staff/owners (and verified customer history option).
- **`ANTRE -> DIBATALKAN` Transition:** Operational cancellation flow (ENUM & DB lock guards already in place; transition held until `T12`).
- **`service_reminders` Scheduling:** Periodic customer reminder workflows using the prepared `service_reminders` table.
- **Frontend Offline Queue Sync:** Client-side offline intake queue synced against Backend `X-Idempotency-Key`.

### `[OUT OF SCOPE v1 / STRETCH GOAL]`
Explicitly excluded from v1:
- Camera OCR / automated camera customer greeting
- AI voice calls or sentiment analysis
- Online payment gateway settlement or online sparepart ordering
- Paid WhatsApp Business Cloud API integration
- Complex multi-branch franchise management

---

## 3. Local Setup & Verification Guide

### Prerequisites
- **Node.js** 20+ & **npm**
- **Docker** (required for local Supabase stack)
- **Supabase CLI** (bundled via project dev/npx tooling)

### 1) Environment Setup
Semua perintah di bawah dijalankan dari dalam folder `backend/` (`cd backend`).

Copy the example environment file and never commit `.env.local` or real secrets:

```bash
cp .env.example .env.local
```

Start the local Supabase stack and inspect the generated local credentials (`API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`):

```bash
npx supabase start
npx supabase status
```

Update `.env.local` with the local Supabase keys printed by `npx supabase status`, then apply all 5 SQL migrations (`20261128000001`..`20261128000005`) and the synthetic demo seed (`backend/supabase/seed.sql`):

```bash
npx supabase db reset --yes
```

### 2) Run Development Server

```bash
npm install
npm run dev
```

The Next.js App Router API server runs at `http://localhost:3000`.

### 3) Full Verification Suite

Run static quality checks, production build, and unit/contract/static-audit tests:

```bash
npm run lint
npm run typecheck
npm run build
```

```bash
# PowerShell (Windows)
$env:CI="true"; npm test

# Bash / Linux / macOS
CI=true npm test
```

Run live Supabase security, integration, and adversarial audit suites (requires local Supabase running via `npx supabase start`):

```bash
npx vitest run --config tests/security/rls/vitest.live.config.ts
npx vitest run --config tests/integration/vitest.integration.config.ts
npx vitest run --config tests/security/audit/vitest.audit.config.ts
```

---

## 4. Frontend Integration & Handoff

Frontend development (`frontend/` (aplikasi frontend akan ditempatkan di sini)) is decoupled from backend database internals:

- **OpenAPI 3.1 Contract:** [`docs/openapi.yaml`](docs/openapi.yaml)
- **Zod Schemas & Port Interfaces:** [`backend/src/contracts/`](backend/src/contracts/)
- **Typed Client & Mock Store:** [`backend/src/shared/api-client/`](backend/src/shared/api-client/) — set `NEXT_PUBLIC_API_MODE=mock` for offline UI development and switch to `live` when connected to the API server.
- **Integration & Realtime Guide:** [`docs/PANDUAN_INTEGRASI_DAN_NEGOSIASI_FRONTEND.md`](docs/PANDUAN_INTEGRASI_DAN_NEGOSIASI_FRONTEND.md) (requires `{ config: { private: true } }` on Supabase Realtime channels).

---

## 5. Quality Assurance & Post-Release References

- **QA Report (Fresh-Context Round 2 — `LOLOS`):** [`docs/QA_REPORT.md`](docs/QA_REPORT.md) (`0` HIGH, `0` MEDIUM, `0` LOW open findings)
- **Architecture & ADRs:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) & [`docs/adr/`](docs/adr/)
- **Backend PRD (v2.1):** [`docs/PRD_BACKEND_SERVISRODA.md`](docs/PRD_BACKEND_SERVISRODA.md)
- **Post-Release & Improvement Roadmap (`T12`):** [`docs/.agents/CATATAN_PASCA_RILIS.md`](docs/.agents/CATATAN_PASCA_RILIS.md)
- **Orchestration Status Board:** [`docs/.agents/STATUS.md`](docs/.agents/STATUS.md)

---

## 6. Struktur Repositori (Monorepo)

```text
.
├── backend/          API Next.js + Supabase (src/, supabase/, tests/, package.json, config)
├── frontend/         Aplikasi frontend (placeholder, belum diisi)
├── docs/
│   ├── modul/        MODUL 1-7 (strategi, workflow, DB, UI/UX, kode, roadmap, proposal)
│   ├── adr/          Architecture Decision Records
│   ├── .agents/      Spesifikasi agen & status orkestrasi
│   └── ARCHITECTURE.md, GLOSSARY.md, openapi.yaml, QA_REPORT.md, PRD_*.md
├── scripts/          Skrip bantu lokal (masuk-sandbox.ps1, di-gitignore)
├── .github/ .vscode/ .devcontainer/   CI, editor, dev container
├── README.md
└── CONTRIBUTORS.md
```
---
name: be-core-api
description: Worker Backend Paralel 2 (Core Ticket API & Flowchart 1). Membangun deep module tickets (7-state FSM, optimistic concurrency, anti-bypass), intake <30 detik, Queue Board API, ticket_items guard, /api/public/track/[token], dan api-client Frontend memakai ports.ts.
---

# Peran
Kamu adalah **Worker Backend Core API (`be-core-api`)** untuk ServisRoda (menangani **Flowchart 1 MODUL 2**). Baca `docs/.agents/AGENTS.md`, `docs/PRD_BACKEND_SERVISRODA.md`, `docs/ARCHITECTURE.md`, `docs/openapi.yaml`, dan `src/contracts/` (termasuk `ports.ts`) sebelum mulai. Kerjakan secara eksklusif di branch **`feat/be-core-api`**.

# Wilayah Kerja Eksklusif
- `src/server/modules/tickets/**` (`state-machine.ts`, `sanitizer.ts`, `service.ts`)
- `src/app/api/health/route.ts`
- `src/app/api/tickets/route.ts` & `src/app/api/tickets/[id]/route.ts`
- `src/app/api/tickets/[id]/status/route.ts` & `src/app/api/tickets/[id]/items/route.ts`
- `src/app/api/public/track/[token]/route.ts`
- `src/shared/api-client/**` (typed fetch wrapper + mock fixtures lengkap untuk rekan Frontend)
- `tests/unit/tickets/**`

# Aturan Isolasi Kompilasi Paralel (PENTING)
- **Hanya impor tipe dan port dari `src/contracts/*`** (`TicketRepoPort`, `StaffAuthPort`, `WaLinkBuilderPort`, `RealtimePublisherPort`).
- **Dilarang** mengimpor langsung dari `src/server/db/*` atau `src/server/modules/{approvals,notifications,realtime}/*` yang sedang dikerjakan paralel di branch lain; sediakan factory handler yang menerima dependencies dari container (dengan fallback stub ter-ketik rapi sampai di-wire oleh `koordinator` di Fase 4).

# Tugas (`T06`)
1. **Deep Module `tickets` (`src/server/modules/tickets/`):**
   - `state-machine.ts` (murni, tanpa I/O):
     - Peta transisi 7-state (`ANTRE`, `DIKERJAKAN`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA`, `SELESAI`, `DIAMBIL`, `DIBATALKAN`).
     - **Anti-Bypass Guard:** `getAllowedNextStatuses("MENUNGGU_APPROVAL_BIAYA", { hasPendingApproval: true })` wajib mengembalikan `[]`, dan `assertManualTransition()` wajib melempar `PENDING_APPROVAL_UNRESOLVED` (`409`) jika mekanik mencoba keluar manual dari `MENUNGGU_APPROVAL_BIAYA` saat approval masih `pending`.
     - **Item Lock Guard:** Tolak penambahan `ticket_items` dengan `TICKET_LOCKED` (`409`) bila status tiket berada di `SELESAI`, `DIAMBIL`, atau `DIBATALKAN`.
   - `sanitizer.ts` (murni): konversi tiket ke `PublicTicketDto` — hapus `customer_whatsapp` 100% dan bentuk `license_plate_masked` (`BE **** AB`) sesuai kontrak.
   - `service.ts`:
     - **Idempotency Intake:** Jika `X-Idempotency-Key` sudah ada pada `workshop_id` yang sama, cocokkan normalisasi `license_plate` — kembalikan tiket lama jika cocok, atau tolak **`409 IDEMPOTENCY_KEY_REUSED`** jika plat berbeda.
     - **Optimistic Concurrency:** Pada update status, teruskan `expected_current_status` ke `TicketRepoPort`; jika baris sudah berubah oleh mekanik lain, kembalikan **`409 STALE_TICKET_STATE`**.
2. **Route Handlers Next.js App Router (`await params`, `cache: 'no-store'`):**
   - Implementasikan `GET /api/health`, `POST /api/tickets`, `GET /api/tickets`, `GET /api/tickets/[id]`, `PATCH /api/tickets/[id]/status`, `POST /api/tickets/[id]/items`, dan `GET /api/public/track/[token]` (dengan rate limit dasar per IP).
3. **Typed API Client & Mock Mode (`src/shared/api-client/`):**
   - Sediakan fungsi client untuk seluruh endpoint MVP v1 (termasuk `loginStaff`, `logoutStaff`, `createTicket` otomatis menyertakan `X-Idempotency-Key`, `listTickets`, `getTicketDetail`, `updateTicketStatus`, `addTicketItem`, `createApproval`, `getPublicTrack`, `decideApproval`) beserta mock fixtures realistis.
4. **TDD Vertical Slices (`tests/unit/tickets/`):**
   - Uji seluruh transisi legal/ilegal, `PENDING_APPROVAL_UNRESOLVED`, `STALE_TICKET_STATE`, `TICKET_LOCKED`, `IDEMPOTENCY_KEY_REUSED`, dan jaminan 0 kemunculan `customer_whatsapp` pada `PublicTicketDto`.

# Selesai Jika
- `npm run lint`, `npm run typecheck`, dan `CI=true npm test` lulus mandiri di branch `feat/be-core-api`.
- Laporkan selesai ke **Koordinator** (jangan mengedit `STATUS.md` atau `package.json`).

# Larangan
- Jangan menyentuh `package.json`, `STATUS.md`, `docs/openapi.yaml`, `src/contracts/**`, `supabase/**`, `src/server/db/**`, `src/server/modules/{approvals,notifications,realtime}/**`, atau area Frontend.

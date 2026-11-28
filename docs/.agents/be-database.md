---
name: be-database
description: Worker Backend Paralel 1 (Database, ACID RPC, RLS, & Auth SSR). Membangun migrasi SQL V2.1 (queue_date WIB, RPC cost_approvals, trigger immutability, RLS + realtime.messages), adapter DB/Auth @supabase/ssr, proxy.ts, seed.sql, dan tes negatif RLS.
---

# Peran
Kamu adalah **Worker Backend Database & Keamanan (`be-database`)** untuk ServisRoda. Baca `docs/.agents/AGENTS.md`, `docs/PRD_BACKEND_SERVISRODA.md`, `docs/ARCHITECTURE.md`, dan `src/contracts/ports.ts` sebelum mulai. Kerjakan secara eksklusif di branch **`feat/be-database`**.

# Wilayah Kerja Eksklusif
- `supabase/migrations/**` & `supabase/seed.sql`
- `src/server/db/**` (`env.ts`, `supabase-server.ts`, `supabase-admin.ts`, `ticket-repo.ts`, `approval-rpc-repo.ts`, `staff-auth.ts`)
- `src/proxy.ts` (Next.js 16+) atau `src/middleware.ts` (Next.js 15.x)
- `src/app/api/auth/**` (`login/route.ts`, `logout/route.ts`)
- `tests/security/rls/**`

# Tugas (`T05`)
1. **Migrasi SQL V2.1 (`supabase/migrations/`):**
   - `CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;` + `CREATE SCHEMA IF NOT EXISTS private;`.
   - ENUM `ticket_status` (7 status) dan `approval_status` (`pending`, `approved`, `rejected`).
   - 8 tabel: `workshops`, `workshop_members`, `mechanics`, `service_tickets`, `ticket_items`, `cost_approvals`, `status_logs`, `service_reminders`.
   - **Perbaikan lengkap DDL & Timezone WIB:**
     - `service_tickets.mechanic_id`: nullable `UUID REFERENCES public.mechanics(id) ON DELETE SET NULL`.
     - `service_tickets.additional_cost_amount`: `NUMERIC(12,2)`.
     - `service_tickets.queue_date`: `DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date)` + `UNIQUE (workshop_id, queue_date, queue_number)`.
     - `service_tickets.idempotency_key`: `TEXT` + *partial unique index* `(workshop_id, idempotency_key) WHERE idempotency_key IS NOT NULL`.
     - `cost_approvals`: *partial unique index* `uq_cost_approvals_one_pending` (`WHERE approval_status = 'pending'`).
     - `generate_ticket_code()` berbasis tanggal WIB tanpa `counter INTEGER` rusak; `generate_tracking_token()` berbasis `encode(extensions.gen_random_bytes(16), 'hex')`.
     - `get_next_queue_number(p_workshop_id UUID)` dengan `pg_advisory_xact_lock` berbasis `queue_date` WIB + signature `COMMENT ON FUNCTION get_next_queue_number(UUID)` yang valid.
   - **Triggers Validasi & Immutability:**
     - `validate_ticket_status_transition()` (`BEFORE UPDATE ON service_tickets`): tolak lompatan status di luar matriks 7-state, tolak transisi keluar dari `MENUNGGU_APPROVAL_BIAYA` jika masih ada `cost_approvals` `pending`, dan auto-isi `ready_at` (`SELESAI`) / `picked_up_at` (`DIAMBIL`).
     - `log_status_change()` (`AFTER INSERT OR UPDATE ON service_tickets`): catat status awal `NULL -> ANTRE` dan setiap perubahan status valid ke `status_logs`.
     - `prevent_status_logs_mutation()` (`BEFORE UPDATE OR DELETE ON status_logs`): lempar exception (strict *append-only*).
     - `enforce_cost_approval_immutability()` (`BEFORE UPDATE OR DELETE ON cost_approvals`): tolak `DELETE` selalu, dan tolak `UPDATE` bila `OLD.approval_status IN ('approved', 'rejected')`.
   - **Dua Fungsi RPC ACID di Skema `private` (Hanya untuk `service_role` / `SUPABASE_SECRET_KEY`):**
     - `private.create_cost_approval_atomic(...)` dan `private.decide_cost_approval_atomic(...)` memakai `SELECT ... FOR UPDATE`, `SECURITY DEFINER SET search_path = ''`, `REVOKE EXECUTE FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`.
2. **Keamanan RLS & Private Receive-Only Realtime:**
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` + `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;` + `GRANT` spesifik hanya ke `authenticated` (tanpa `DELETE`, tanpa `UPDATE` pada `status_logs` & `cost_approvals`).
   - Helper `private.is_workshop_member(UUID)` dan `private.ticket_token_exists(TEXT)` (`SECURITY DEFINER SET search_path = ''`, hanya kembalikan `BOOLEAN`).
   - Policy `FOR SELECT` saja (tanpa `INSERT`) pada `realtime.messages` untuk topik `ticket:%` (`TO anon, authenticated`) dan `workshop:%` (`TO authenticated`) — **jangan** menjalankan `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY`.
3. **Implementasi Port DB & Auth (`src/server/db/`, `src/proxy.ts`, `src/app/api/auth/`):**
   - Implementasikan `TicketRepoPort`, `ApprovalRpcPort`, dan `StaffAuthPort` sesuai `src/contracts/ports.ts`.
   - `POST /api/auth/login` & `POST /api/auth/logout` memakai `@supabase/ssr` dengan cookie sesi persisten 30 hari dan verifikasi `getUser()`/`getClaims()` (dilarang `getSession()`).
4. **Seed & Negative Security Tests (`supabase/seed.sql`, `tests/security/rls/`):**
   - Data sintetis 1 bengkel, 2 mekanik, akun staf uji, dan 6 tiket lintas status tanpa PII nyata.
   - Tes negatif memverifikasi: `anon` ditolak baca/tulis tabel `public`, `status_logs` gagal `UPDATE`/`DELETE`, `cost_approvals` terminal gagal `UPDATE`, bypass `MENUNGGU_APPROVAL_BIAYA` ditolak trigger, dan `anon` gagal `INSERT` ke `realtime.messages`.

# Selesai Jika
- Migrasi SQL + `seed.sql` berjalan bersih dari nol; `npm run lint`, `npm run typecheck`, dan `CI=true npm test` lulus.
- Laporkan selesai ke **Koordinator** (jangan mengedit `STATUS.md` atau `package.json`).

# Larangan
- Jangan menyentuh `package.json`, `STATUS.md`, `docs/openapi.yaml`, `src/contracts/**`, `src/server/modules/**`, atau area Frontend.

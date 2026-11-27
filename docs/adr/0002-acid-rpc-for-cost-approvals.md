# ADR-0002: PostgreSQL ACID RPC (`private.*`) untuk Siklus `cost_approvals`

- **Status:** Accepted (Fase 1 — Menunggu Gate 1)
- **Tanggal:** 2026-11-27
- **Pembuat Keputusan:** `arsitek` (diselaraskan dengan PRD V2.1 & `AGENTS.md`)

## Konteks
Supabase HTTP/PostgREST client (`@supabase/supabase-js`) mengeksekusi setiap permintaan `.insert()` dan `.update()` dalam transaksi HTTP terpisah — tidak ada dukungan transaksi multi-statement antar-tabel langsung dari layer TypeScript. Pada Flowchart 2 (*Cost Approval*), dua operasi kritis menyentuh lebih dari satu tabel sekaligus:
1. **Pengajuan biaya:** Membaca status tiket (`DIKERJAKAN`), memastikan belum ada approval `pending`, menyisipkan baris `cost_approvals`, dan mengubah `service_tickets.ticket_status` menjadi `MENUNGGU_APPROVAL_BIAYA`.
2. **Keputusan pelanggan (`approved` / `rejected`):** Memverifikasi pasangan `tracking_token` + `approval_id`, memastikan masih `pending`, mengubah `cost_approvals` menjadi terminal (`approved`/`rejected`), mengembalikan `service_tickets.ticket_status` menjadi `DIKERJAKAN`, dan mencatat alasan eksplisit ke `status_logs`.

Jika dilakukan sebagai beberapa panggilan HTTP terpisah dari Next.js, kegagalan parsial atau *double-click* konkuren dapat meninggalkan tiket terjebak di `MENUNGGU_APPROVAL_BIAYA` atau menghasilkan keputusan ganda.

## Keputusan
1. **Dua Fungsi RPC ACID di Skema `private`:**
   - `private.create_cost_approval_atomic(p_ticket_id UUID, p_workshop_id UUID, p_amount NUMERIC, p_description TEXT, p_actor TEXT)`
   - `private.decide_cost_approval_atomic(p_tracking_token TEXT, p_approval_id UUID, p_decision public.approval_status)`
2. **Row-Level Locking & Partial Unique Index:** Kedua fungsi mengunci baris tiket/approval memakai `SELECT ... FOR UPDATE`, didukung *partial unique index* `uq_cost_approvals_one_pending` (`WHERE approval_status = 'pending'`).
3. **Eksekusi Server-Only:** Kedua RPC memakai `SECURITY DEFINER SET search_path = ''`, dan hak eksekusi dicabut dari `PUBLIC, anon, authenticated` lalu diberikan khusus kepada `service_role` (dipanggil server Next.js via `SUPABASE_SECRET_KEY`).
4. **Anti-Bypass & Terminal Immutability di Layer DB + Aplikasi:**
   - Trigger `BEFORE UPDATE` (`validate_ticket_status_transition`) menolak perpindahan keluar dari `MENUNGGU_APPROVAL_BIAYA` selama masih ada baris `cost_approvals` berstatus `pending`, dan `PATCH /api/tickets/[id]/status` mengembalikan `409 PENDING_APPROVAL_UNRESOLVED`.
   - Trigger `enforce_cost_approval_immutability` melarang `DELETE` serta menolak `UPDATE` ketika `OLD.approval_status IN ('approved', 'rejected')`.
   - Keputusan `pending` tidak pernah otomatis menjadi `approved` oleh timeout (*Anti-Silent Approval*).
5. **Pencegahan Duplikasi `status_logs`:** `private.decide_cost_approval_atomic` menggunakan transaction-local `set_config('app.status_log_actor', ...)` dan `set_config('app.status_log_note', ...)` sehingga trigger `AFTER INSERT OR UPDATE` (`log_status_change()`) menjadi **penulis tunggal** yang mencatat keputusan pelanggan tanpa menyisipkan dua baris log untuk satu transaksi.

## Konsekuensi & Trade-off
- **Positif:** Menjamin atomisitas 100% (all-or-nothing), mencegah *race condition* double-click dan bypass mekanik, serta membuat audit trail `status_logs` konsisten dan *append-only*.
- **Negatif / Biaya:** Sebagian logika validasi transisi biaya berada di PL/pgSQL PostgreSQL sehingga pengujian penuh wajib melibatkan database PostgreSQL lokal (`supabase start` / `tests/security/rls/`), sementara unit test modul TypeScript menguji `ApprovalRpcPort` melalui *double*/stub ter-ketik.
- **Sulit Dibalik:** Memindahkan kembali transaksi ini ke client HTTP akan membuka kembali celah *partial failure*.

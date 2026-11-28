# PRD BACKEND — ServisRoda (MVP v1 & Hardened v2)

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB  
**Pemilik Dokumen & Penanggung Jawab Backend:** Muhammad Rifky Putra Asisyaefi (*Backend, Database, Keamanan RLS, Realtime & Integrasi WhatsApp `wa.me`*)  
**Tanggal Dokumen:** 27 November 2026 (Revisi Audit Arsitektur & Keamanan v2.1)  
**Referensi Kanonik:** `docs/modul/MODUL1_Dokumen_Strategi_Produk_Audit_Kepatuhan_Analisis_Sistem.md`, `docs/modul/MODUL2_Master_Workflow_Flowchart_Arsitektur_Bisnis.md`, `docs/modul/MODUL3_Desain_Basis_Data_Relasional_State_Machine.md`

---

## 1. Ringkasan Eksekutif, Label Kejujuran, & Cakupan Peran Backend

Dokumen ini menetapkan spesifikasi kebutuhan teknis (*Product Requirements Document*) khusus lapisan **Backend** untuk **ServisRoda**. Seluruh klaim fitur menggunakan **tiga label kejujuran kanonik STACK 2026** dari MODUL 1 (ditambah status kesiapan kode aktual agar tidak ada fitur rencana yang diklaim telah selesai sebelum lulus uji):

- **Scope `[IMPLEMENTED / MVP v1]`** *(Status kode saat ini: `IN PROGRESS — Target Semifinal 30 Nov 2026`; baru boleh diklaim `[IMPLEMENTED / MVP v1]` di proposal/video setelah lulus audit Fase 5)*.
- **Scope `[PLANNED / SEMIFINAL-FINAL]`** — Disiapkan skema & kontraknya sekarang, diimplementasikan pada Improvement Phase (**7–16 Desember 2026**) menuju Final Day (**19 Desember 2026**).
- **Scope `[OUT OF SCOPE v1 / STRETCH GOAL]`** — Tidak dibangun di v1 (*camera greeting*, *payment gateway settlement*, *online sparepart ordering*, WhatsApp Business Cloud API berbayar, multi-bengkel kompleks).

### Batas Tanggung Jawab Backend (Muhammad Rifky Putra Asisyaefi)
- **Dalam Cakupan:** Skema PostgreSQL & migrasi Supabase, fungsi RPC transaksional, Row Level Security (RLS) & Auth SSR staf/mekanik, Route Handlers Next.js App Router (`/api/*`), mesin status (*7-State Machine*) + audit *append-only* `status_logs`, modul `cost_approvals` atomik, generator tautan WhatsApp `wa.me`, publikasi Supabase Realtime Broadcast privat ter-sanitasi, validasi Zod & kontrak OpenAPI 3.1 + port interface untuk Frontend, pengujian Vitest, serta *synthetic seed data* untuk demo.
- **Di Luar Cakupan (Milik Rekan Frontend):** Implementasi halaman UI (`src/app/(workshop)/`, `src/app/track/`, `src/components/`), styling, dan interaksi komponen browser. Backend hanya menyediakan kontrak tipe (`src/contracts/`), spesifikasi API, dan mock fixture.

> **Catatan Sinkronisasi Tim:** Pada MODUL 1 bagian Identitas Tim, pembagian peran tertulis perlu diselaraskan bersama Leader (`Adytia Agustiawan`) dan rekan Frontend (`Sulis Stiono`) sebelum ekspor PDF proposal Semifinal agar peran resmi Muhammad Rifky Putra Asisyaefi konsisten sebagai **Backend**.

---

## 2. Perbandingan Versi 1 (Baseline MODUL 1–3) vs Versi 2 (Hardened Backend)

| Dimensi | Versi 1 (Baseline MODUL 1–3) | Versi 2 (Penyempurnaan Teknis v2.1 — Target Implementasi) |
|---|---|---|
| **Skema Database (`MODUL 3`)** | 7 tabel dasar + fungsi `generate_ticket_code`, `generate_tracking_token`, `get_next_queue_number`, trigger `log_status_change`. | Memperbaiki **6 bug DDL**, menambah kolom eksplisit `queue_date DATE` (zona waktu `Asia/Jakarta` agar reset antrean tepat pukul 00:00 WIB dan bebas error indeks `42P17`), **advisory lock** anti-bentrok, trigger `BEFORE UPDATE` validator 7-state, serta trigger `AFTER INSERT OR UPDATE` pada `status_logs` *append-only*. |
| **Autentikasi Mekanik vs US-01 (`<30 detik`)** | Tanpa login mekanik pada US-01 (berisiko siapa pun yang tahu URL bengkel bisa memanipulasi antrean). | **Persistent Staff Session (`@supabase/ssr`, cookie 30 hari):** Staf cukup login 1x di perangkat HP bengkel (`/api/auth/login`); selama jam kerja form intake langsung terbuka tanpa login ulang sehingga target `<30 detik` tetap tercapai sekaligus menegakkan RLS `TO authenticated`. |
| **Keamanan RLS & Immutability** | Policy `USING (true)` / `WITH CHECK (true)` untuk publik pada seluruh tabel inti. | **Zero `anon` Table Leak + Immutability:** `REVOKE ALL` dari `anon`/`authenticated`, `GRANT` minimal, RLS ketat `TO authenticated` scoped `workshop_id` dengan `(select auth.uid())`, helper `SECURITY DEFINER` di skema non-ekspos `private`, `status_logs` dikunci *append-only* (tanpa `UPDATE`/`DELETE`), dan `cost_approvals` terminal dikunci *immutable*. |
| **Akses Pelanggan (`/track/[token]`)** | Akses langsung ke tabel `service_tickets` memakai token. | Lewat Next.js Route Handler server-only (`SUPABASE_SECRET_KEY`) yang memvalidasi `tracking_token` dan **menyaring PII** (`customer_whatsapp` tidak pernah dikembalikan mentah ke publik). |
| **Sinkronisasi Realtime (Flowchart 3)** | Postgres Changes langsung pada `service_tickets` atau Broadcast publik yang rawan *spoofing*. | **Private Receive-Only Broadcast:** *Allow public access* dimatikan di Supabase Realtime; kedua topik (`workshop:<workshop_id>` dan `ticket:<tracking_token>`) memakai `{ config: { private: true } }` dengan policy `SELECT`-only pada `realtime.messages` (klien hanya bisa mendengar, **tidak bisa mengirim/memalsukan** event; hanya server `SUPABASE_SECRET_KEY` yang mempublikasikan Broadcast tanpa PII). |
| **Persetujuan Biaya (Flowchart 2)** | Update `cost_approvals` dan `service_tickets` terpisah lewat client/HTTP (rawan *partial failure* & *mechanic bypass*). | **ACID RPC Functions (`SECURITY DEFINER` khusus `service_role`):** Pengajuan biaya dan keputusan pelanggan (`approved`/`rejected`) dieksekusi dalam **satu transaksi PostgreSQL** (`FOR UPDATE` row lock). `PATCH /api/tickets/[id]/status` dilarang melompati `MENUNGGU_APPROVAL_BIAYA` selama approval masih `pending` (`409 PENDING_APPROVAL_UNRESOLVED`), serta menjamin **Anti-Silent Approval**. |
| **Concurrency & Ketahanan Koneksi** | Reconnect otomatis Realtime + paper fallback. | Optimistic concurrency (`expected_current_status` → `409 STALE_TICKET_STATE`) saat dua mekanik menekan tombol bersamaan, header **`X-Idempotency-Key`** dengan validasi kecocokan payload (`409 IDEMPOTENCY_KEY_REUSED`), serta `supabase/seed.sql` untuk demo Final Day. |
| **Arsitektur Modular Paralel** | Route Handlers memanggil DB langsung. | **Deep Modules & Port Interfaces (`src/contracts/ports.ts`):** Kontrak port dibekukan di Fase 1 agar 3 worker Backend paralel dapat dikompilasi dan diuji secara independen tanpa konflik file. |

---

## 3. Tech Stack Backend Tetap (Standar 2026)

| Lapisan | Teknologi | Standar Implementasi |
|---|---|---|
| **Bahasa** | TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) | Nol `any` tanpa alasan eksplisit; tipe request/response diturunkan via `z.infer`. |
| **Runtime & API** | Next.js App Router (`v15+` / `v16.x`) — Route Handlers (`app/api/**/route.ts`) | Wajib `await params`, `await cookies()`, `await headers()`. `GET` Route Handlers dinamis (`cache: 'no-store'`). Gunakan `src/proxy.ts` (Next 16+) atau `src/middleware.ts` (Next 15.x) untuk refresh sesi & CORS. |
| **Database & Realtime** | Supabase PostgreSQL 15+ & Supabase Realtime | Gunakan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di client dan server-only `SUPABASE_SECRET_KEY` (diprioritaskan di atas legacy JWT `service_role`) di server. |
| **Auth Staf / Mekanik** | `@supabase/ssr` | Verifikasi sisi server wajib menggunakan `supabase.auth.getUser()` atau `getClaims()`, **dilarang** memakai `getSession()` untuk otorisasi. |
| **Validasi & Kontrak** | Zod + OpenAPI 3.1 (`docs/openapi.yaml`) | Satu skema Zod di `src/contracts/` untuk validasi runtime Backend, port antar-modul, dan tipe bersama Frontend. |
| **Notifikasi (v1)** | Builder URL `https://wa.me/<628...>?text=...` | *Zero-install click-to-chat*; normalisasi nomor Indonesia (`08xx` / `+628xx` → `628xx`). |
| **Pengujian** | Vitest (`CI=true npm test`) | Unit test seam (FSM, E.164, `wa.me`), integration test Route Handler, contract test, dan negative security/RLS test. |

---

## 4. Pemetaan User Stories & Acceptance Criteria Backend (Selaras MODUL 1 & 2)

### 4.1 Cakupan MVP v1 — Kelas Scope MODUL 1: `MVP v1` *(Target Selesai Semifinal 30 Nov 2026)*

| ID | User Story (MODUL 1) | Modul Backend | Acceptance Criteria Teknis |
|---|---|---|---|
| **Auth Staf** | Sesi Kerja Bengkel Persisten | `db/auth` | `POST /api/auth/login` & `POST /api/auth/logout` menerbitkan/menghapus cookie sesi `@supabase/ssr` berdurasi panjang sehingga mekanik cukup login sekali di HP bengkel tanpa menghambat target intake `<30 detik`. |
| **US-01** | Intake Tiket Cepat (`<30 detik`) | `tickets` | `POST /api/tickets` menerima `license_plate`, `customer_whatsapp`, `complaint`, `customer_name_initial?` + opsional `X-Idempotency-Key`; validasi Zod `<50ms`; menghasilkan `ticket_code` (`SR-YYYYMMDD-XXXX`), `queue_date` WIB, `queue_number` urut harian *atomic*, `tracking_token` (128-bit hex), status awal `ANTRE`, log awal di `status_logs` (`AFTER INSERT`), dan URL `wa_link`. |
| **US-02** | Papan Antrean Real-time | `tickets`, `realtime` | `GET /api/tickets` mengembalikan tiket bengkel aktif terurut `queue_number`; `PATCH /api/tickets/[id]/status` mendukung guard `expected_current_status` (`409 STALE_TICKET_STATE`), menolak bypass `MENUNGGU_APPROVAL_BIAYA` jika approval masih `pending` (`409 PENDING_APPROVAL_UNRESOLVED`), dan mempublikasikan Broadcast privat ke `workshop:<workshop_id>` serta `ticket:<token>`. |
| **US-03** | Notifikasi WhatsApp (`wa.me`) | `notifications` | Respons pembuatan tiket, perubahan status ke `MENUNGGU_SPAREPART`/`SELESAI`, dan pengajuan biaya selalu mengembalikan `wa_link` valid (`https://wa.me/628...?text=...`) lengkap dengan kode tiket, nomor antrean, status, dan URL `/track/[token]`. |
| **US-04** | Ajukan Persetujuan Biaya Tambahan | `approvals` | `POST /api/tickets/[id]/approvals` memanggil RPC transaksional `private.create_cost_approval_atomic`: mengunci baris tiket (`FOR UPDATE`), memastikan status `DIKERJAKAN` dan belum ada approval `pending` (`409 PENDING_APPROVAL_EXISTS`), menyimpan `cost_approvals` (`pending`), mengubah tiket ke `MENUNGGU_APPROVAL_BIAYA`, mencatat `status_logs`, dan mengembalikan `approval_url` + `wa_link`. |
| **US-07 & US-08** | Pelacakan Pelanggan Real-time (`/track/[token]`) | `tickets`, `realtime` | `GET /api/public/track/[token]` tanpa login mengembalikan `ticket_code`, `queue_number`, `ticket_status`, `license_plate_masked` (atau sesuai kontrak FE), `complaint`, `items`, `timeline` (`status_logs`), dan `active_approval` — **tanpa** `customer_whatsapp` mentah. Update live diterima via channel privat *receive-only* `ticket:<token>`. |
| **US-09** | Setujui / Tolak Biaya Tambahan | `approvals`, `realtime` | `POST /api/public/track/[token]/approvals/[approvalId]` memanggil RPC transaksional `private.decide_cost_approval_atomic`: memverifikasi kecocokan `tracking_token` + `approvalId` (`404` anti-IDOR), memastikan status masih `pending` (`409 APPROVAL_ALREADY_DECIDED`), mengisi `customer_decided_at`, mengembalikan tiket ke `DIKERJAKAN`, mencatat keputusan di `status_logs`, dan broadcast `approval.decided` ke papan mekanik. |
| **US-10** | Notifikasi Motor Siap Diambil | `tickets`, `notifications` | Saat status berpindah `DIKERJAKAN` → `SELESAI`, trigger DB mengisi `ready_at = now()`, mencatat `status_logs`, server mempublikasikan Broadcast, dan mengembalikan `wa_link` siap kirim. Saat diambil (`SELESAI` → `DIAMBIL`), trigger mengisi `picked_up_at = now()`. Penambahan `ticket_items` dikunci (`409 TICKET_LOCKED`) begitu status mencapai `SELESAI`/`DIAMBIL`/`DIBATALKAN`. |

### 4.2 Cakupan Tahap Lanjutan — Label Kanonik: `[PLANNED / SEMIFINAL-FINAL]`

| ID | User Story | Endpoint / Tabel | Keterangan |
|---|---|---|---|
| **US-05** | Dashboard Ringkasan Pemilik Bengkel | `GET /api/dashboard/summary` | Agregasi harian WIB: jumlah tiket per status hari ini dan total `additional_cost_amount` berstatus `approved`. |
| **US-06** | Riwayat Servis per Plat Nomor | `GET /api/history?license_plate=...` | Pencarian tiket historis milik bengkel untuk staf/pemilik; akses mandiri pelanggan direncanakan memakai token verifikasi terpisah. |
| **Reminder** | Pengingat Berkala / Belum Respon | Tabel `service_reminders` | Skema disiapkan di migrasi v1; penjadwalan masuk Improvement Phase (7–16 Des 2026). |
| **Cancel** | Pembatalan Tiket | Status `DIBATALKAN` | Transisi `ANTRE` → `DIBATALKAN` (terminal) disiapkan di ENUM & FSM. |

---

## 5. Perbaikan Skema Basis Data, RPC Transaksional, & RLS (Penyempurnaan MODUL 3)

### 5.1 Perbaikan 6 Bug DDL MODUL 3 + Penanganan Timezone WIB
1. **`service_tickets.mechanic_id`:** Diubah menjadi `UUID REFERENCES public.mechanics(id) ON DELETE SET NULL` (nullable, menghapus konflik `NOT NULL` vs `ON DELETE SET NULL`).
2. **`generate_ticket_code()`:** Menghapus variabel `counter INTEGER` yang rusak di MODUL 3 dan memakai tanggal WIB `(now() AT TIME ZONE 'Asia/Jakarta')`.
3. **`pgcrypto` & `generate_tracking_token()`:** Menggunakan `CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;` dan `encode(extensions.gen_random_bytes(16), 'hex')` (32 karakter hex URL-safe, 128-bit entropi, kompatibel di seluruh versi PostgreSQL).
4. **Konsistensi Tipe Biaya:** `service_tickets.additional_cost_amount` disamakan menjadi `NUMERIC(12,2)` (selaras dengan `cost_approvals.additional_cost_amount`).
5. **Kolom Eksplisit `queue_date` & Advisory Lock Antrean Harian:**
   - Menambahkan kolom `queue_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date)` pada `service_tickets` dengan constraint `UNIQUE (workshop_id, queue_date, queue_number)` (menghindari bug reset antrean pukul 07:00 WIB akibat `CURRENT_DATE` UTC dan menghindari error indeks non-`IMMUTABLE` `42P17`).
   - `get_next_queue_number(p_workshop_id UUID)` mengunci transaksi dengan `PERFORM pg_advisory_xact_lock(hashtext('queue:' || p_workshop_id::text || ':' || ((now() AT TIME ZONE 'Asia/Jakarta')::date)::text));` serta memperbaiki signature `COMMENT ON FUNCTION get_next_queue_number(UUID)`.
6. **Pemisahan Trigger Validasi (`BEFORE`) vs Audit Log (`AFTER`) + Immutability:**
   - `validate_ticket_status_transition()` berjalan pada **`BEFORE UPDATE`** untuk menolak lompatan status ilegal dan mengisi otomatis `ready_at` (`SELESAI`) serta `picked_up_at` (`DIAMBIL`).
   - `log_status_change()` berjalan pada **`AFTER INSERT OR UPDATE`** sehingga log awal (`NULL -> ANTRE`) tidak melanggar foreign key `23503` dan hanya mencatat transaksi yang valid.
   - **`status_logs` Append-Only:** Trigger `prevent_status_logs_mutation()` (`BEFORE UPDATE OR DELETE ON status_logs`) selalu melempar exception agar jejak audit tidak dapat dimodifikasi atau dihapus.
   - **`cost_approvals` Terminal Immutability:** Trigger `enforce_cost_approval_immutability()` (`BEFORE UPDATE OR DELETE ON cost_approvals`) memblokir `DELETE` dan menolak segala `UPDATE` apabila `OLD.approval_status IN ('approved', 'rejected')`.

### 5.2 Matriks Transisi 7-State Machine & Aturan Anti-Bypass

```mermaid
stateDiagram-v2
    [*] --> ANTRE : POST /api/tickets
    ANTRE --> DIKERJAKAN : Mekanik mulai kerja
    ANTRE --> DIBATALKAN : Batal [PLANNED]
    DIKERJAKAN --> MENUNGGU_SPAREPART : Sparepart kosong
    MENUNGGU_SPAREPART --> DIKERJAKAN : Sparepart tiba
    DIKERJAKAN --> MENUNGGU_APPROVAL_BIAYA : RPC create_cost_approval_atomic
    MENUNGGU_APPROVAL_BIAYA --> DIKERJAKAN : RPC decide_cost_approval_atomic (approved/rejected)
    DIKERJAKAN --> SELESAI : Pekerjaan selesai (set ready_at)
    SELESAI --> DIAMBIL : Motor diambil (set picked_up_at)
    DIAMBIL --> [*]
    DIBATALKAN --> [*]
```

**Invarian Ketat Biaya Tambahan & Kebuntuan Operasional (Flowchart 2):**
- Hanya boleh ada maksimal **1** baris `cost_approvals` berstatus `'pending'` per tiket (`CREATE UNIQUE INDEX uq_cost_approvals_one_pending ON public.cost_approvals(service_ticket_id) WHERE approval_status = 'pending';`).
- **Larangan Bypass Mekanik:** Endpoint `PATCH /api/tickets/[id]/status` **wajib menolak** transisi manual dari `MENUNGGU_APPROVAL_BIAYA` ke `DIKERJAKAN` selama masih ada `cost_approvals` berstatus `'pending'` (`409 PENDING_APPROVAL_UNRESOLVED`).
- **Penanganan Pelanggan Tidak Merespons WA:** Sesuai MODUL 2 (*Anti-Silent Approval*), status `'pending'` tidak pernah otomatis berubah menjadi `'approved'`. Jika pelanggan datang langsung/menelepon ke bengkel dan menolak pekerjaan tambahan tanpa sempat membuka WA, pelanggan dapat menekan **Tolak** pada link `/track/[token]` di tempat (atau mekanik mengirim ulang tautan `wa.me`), sehingga bukti penolakan tetap tercatat jujur sebelum tiket kembali ke `DIKERJAKAN`.
- **Dua Fungsi RPC ACID di Skema `private` (Khusus Server `SUPABASE_SECRET_KEY`):**
  1. `private.create_cost_approval_atomic(p_ticket_id UUID, p_workshop_id UUID, p_amount NUMERIC, p_description TEXT, p_actor TEXT)` — mengunci baris `service_tickets` (`FOR UPDATE`), memvalidasi status `DIKERJAKAN`, membuat `cost_approvals` (`pending`), mengubah tiket ke `MENUNGGU_APPROVAL_BIAYA`, dan mengembalikan baris approval dalam 1 transaksi.
  2. `private.decide_cost_approval_atomic(p_tracking_token TEXT, p_approval_id UUID, p_decision approval_status)` — mengunci baris tiket & approval (`FOR UPDATE`), memverifikasi kepemilikan token (anti-IDOR), memastikan masih `pending` (anti-race-condition), memperbarui `approval_status` + `customer_decided_at = now()`, mengembalikan tiket ke `DIKERJAKAN`, serta menulis catatan eksplisit keputusan pelanggan di `status_logs` dalam 1 transaksi.

### 5.3 Keamanan RLS & Private Receive-Only Realtime (Standar Resmi Supabase Nov 2026)

1. **Grants & RLS Tabel `public`:**
   - `ALTER TABLE <tabel> ENABLE ROW LEVEL SECURITY;` pada seluruh 8 tabel (`workshops`, `workshop_members`, `mechanics`, `service_tickets`, `ticket_items`, `cost_approvals`, `status_logs`, `service_reminders`).
   - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;`
   - Berikan `GRANT` spesifik hanya ke `authenticated`: `SELECT` pada `workshops`, `workshop_members`, `mechanics`, `status_logs`; `SELECT, INSERT, UPDATE` pada `service_tickets`; `SELECT, INSERT` pada `ticket_items` dan `cost_approvals` (**tanpa** `DELETE` di seluruh tabel, dan **tanpa** `UPDATE` pada `status_logs` maupun `cost_approvals` oleh `authenticated`). Role `anon` memiliki **nol** grant tabel di `public`.
2. **Skema Non-Ekspos `private` (`SECURITY DEFINER`):**
   - `CREATE SCHEMA IF NOT EXISTS private;` (tidak diekspos pada pengaturan Data API Supabase).
   - `private.is_workshop_member(p_workshop_id UUID)` (`SECURITY DEFINER SET search_path = ''`, cek `(select auth.uid())` terhadap `public.workshop_members`; `REVOKE EXECUTE FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;`).
   - `private.ticket_token_exists(p_token TEXT)` (`SECURITY DEFINER SET search_path = ''`, mengembalikan `BOOLEAN` saja tanpa mengekspos kolom apa pun; `REVOKE EXECUTE FROM PUBLIC; GRANT EXECUTE TO anon, authenticated;` khusus untuk validasi join topik Realtime).
3. **Anti-Spoofing pada Supabase Realtime (`realtime.messages`):**
   - Matikan opsi **Allow public access** pada pengaturan Realtime proyek Supabase.
   - Jangan menjalankan `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY` (sudah aktif bawaan Supabase; menjalankannya memicu error `42501`).
   - Buat **hanya policy `FOR SELECT`** (tanpa policy `FOR INSERT` untuk `anon` maupun `authenticated`) pada `realtime.messages`:
     - Policy Pelanggan (`TO anon, authenticated`): mengizinkan `SELECT` jika `realtime.messages.extension = 'broadcast'`, `realtime.topic() LIKE 'ticket:%'`, dan `(select private.ticket_token_exists(split_part(realtime.topic(), ':', 2)))` bernilai `true`.
     - Policy Staf Bengkel (`TO authenticated`): mengizinkan `SELECT` jika `realtime.messages.extension = 'broadcast'`, `realtime.topic() LIKE 'workshop:%'`, dan `(select private.is_workshop_member(split_part(realtime.topic(), ':', 2)::uuid))` bernilai `true`.
   - Hasilnya: klien browser hanya bisa **mendengarkan** channel privat (`{ config: { private: true } }`) yang valid dan **mustahil mengirim/memalsukan** pesan Broadcast. Seluruh publikasi event dilakukan oleh server Next.js memakai `SUPABASE_SECRET_KEY`.

---

## 6. Spesifikasi API Backend ServisRoda (Next.js App Router)

### 6.1 Format Respons Standar
- **Sukses:** `{ "data": { ... } }`
- **Gagal:** `{ "error": { "code": "...", "message": "...", "fields"?: { ... }, "requestId": "..." } }`

### 6.2 Daftar Lengkap Endpoint

| Method & Path | Akses | Scope STACK 2026 | Fungsi Utama (Alur MODUL 2) |
|---|---|---|---|
| `GET /api/health` | Publik | `MVP v1` | Health check runtime & konektivitas database. |
| `POST /api/auth/login` | Publik | `MVP v1` | Login staf/mekanik via `@supabase/ssr` (cookie sesi persisten di HP bengkel). |
| `POST /api/auth/logout` | Staf (Auth) | `MVP v1` | Mengakhiri sesi staf/mekanik dan membersihkan cookie. |
| `POST /api/tickets` | Staf (Auth) | `MVP v1` | **Flowchart 1 Step 1:** Intake `<30 detik`, dukung `X-Idempotency-Key` (validasi kecocokan plat nomor → `409 IDEMPOTENCY_KEY_REUSED` jika beda), return tiket + `wa_link`. |
| `GET /api/tickets` | Staf (Auth) | `MVP v1` | **Flowchart 1 Step 2:** Daftar tiket bengkel (filter `?status=`, `?date=YYYY-MM-DD`, `?plate=`) + `allowed_next_statuses` + `wa_link`. |
| `GET /api/tickets/[id]` | Staf (Auth) | `MVP v1` | Detail lengkap tiket beserta `ticket_items`, `cost_approvals`, dan `status_logs`. |
| `PATCH /api/tickets/[id]/status` | Staf (Auth) | `MVP v1` | **Flowchart 1 Step 2–5:** Transisi 7-state + optimistic guard `expected_current_status` (`409 STALE_TICKET_STATE`) + blokir bypass approval `pending` (`409 PENDING_APPROVAL_UNRESOLVED`) + Broadcast + `wa_link`. |
| `POST /api/tickets/[id]/items` | Staf (Auth) | `MVP v1` | Tambah item servis/sparepart ke `ticket_items` (ditolak `409 TICKET_LOCKED` jika status `SELESAI`/`DIAMBIL`/`DIBATALKAN`). |
| `POST /api/tickets/[id]/approvals` | Staf (Auth) | `MVP v1` | **Flowchart 2 Step 1–2:** Panggil RPC `create_cost_approval_atomic` → status `MENUNGGU_APPROVAL_BIAYA` + return `approval_url` & `wa_link`. |
| `GET /api/public/track/[token]` | Publik (Token) | `MVP v1` | **Flowchart 1 & 2:** Pelacakan pelanggan zero-install tanpa login (rate-limited, tanpa `customer_whatsapp` mentah). |
| `POST /api/public/track/[token]/approvals/[approvalId]` | Publik (Token) | `MVP v1` | **Flowchart 2 Step 3:** Panggil RPC `decide_cost_approval_atomic` (`approved` / `rejected` 1x pakai) → kembalikan tiket ke `DIKERJAKAN` + Broadcast. |
| `GET /api/dashboard/summary` | Owner/Staf (Auth) | `[PLANNED / SEMIFINAL-FINAL]` | **US-05:** Ringkasan jumlah tiket per status hari ini (WIB) + total biaya tambahan disetujui. |
| `GET /api/history` | Owner/Staf (Auth) | `[PLANNED / SEMIFINAL-FINAL]` | **US-06:** Riwayat servis historis berdasarkan parameter `?license_plate=`. |

---

## 7. Arsitektur Deep Modules, Port Interfaces, & Strategi Pengujian (TDD)

Agar ketiga worker Backend dapat bekerja **paralel tanpa ketergantungan silang branch**, `arsitek` membekukan kontrak data sekaligus **Port Interfaces (`src/contracts/ports.ts`)** sebelum Fase 3 dimulai:

```text
src/
├── contracts/                      # Dibekukan arsitek di Fase 1 (diimpor semua branch & Frontend)
│   ├── common.ts                   # ApiSuccess, ApiError, ErrorCode
│   ├── ticket.ts                   # TicketStatusEnum, CreateTicketSchema, UpdateStatusSchema, PublicTicketDto
│   ├── approval.ts                 # CreateApprovalSchema, DecideApprovalSchema, ApprovalDto
│   ├── auth.ts                     # StaffLoginSchema, StaffSessionDto
│   ├── realtime.ts                 # BroadcastEventSchema (ticket:<token>, workshop:<id>)
│   └── ports.ts                    # TicketRepoPort, ApprovalRpcPort, WaLinkBuilderPort, RealtimePublisherPort
├── server/
│   ├── db/                         # Wilayah be-database (implementasi konkrit Supabase & RPC)
│   └── modules/
│       ├── tickets/                # Wilayah be-core-api (hanya impor src/contracts/*)
│       ├── approvals/              # Wilayah be-realtime-approval (hanya impor src/contracts/*)
│       ├── notifications/          # Wilayah be-realtime-approval (implementasi WaLinkBuilderPort)
│       └── realtime/               # Wilayah be-realtime-approval (implementasi RealtimePublisherPort)
├── shared/
│   └── api-client/                 # Wilayah be-core-api (typed fetch wrapper & mock fixtures Frontend)
├── proxy.ts                        # Wilayah be-database (Next.js 16+; middleware.ts jika Next 15)
└── app/api/                        # Thin Route Handlers sesuai kepemilikan masing-masing worker
```

### Seams Wajib Uji (Vitest — `CI=true npm test`)
1. **Seam State Machine (`tickets/state-machine.ts`):** Seluruh transisi legal/ilegal + blokir manual keluar dari `MENUNGGU_APPROVAL_BIAYA` saat approval `pending` + blokir item pada tiket terminal (`TICKET_LOCKED`).
2. **Seam Notifikasi (`notifications/wa-link-builder.ts`):** Normalisasi nomor WA Indonesia & URL encoding template 4 kondisi.
3. **Seam Persetujuan Biaya (`approvals/service.ts`):** Keputusan `approved`/`rejected`, `409 APPROVAL_ALREADY_DECIDED`, `404` anti-IDOR lintas token, dan anti-silent-approval.
4. **Seam Optimistic Concurrency & Idempotency:** `409 STALE_TICKET_STATE` saat `expected_current_status` tidak cocok, deduplikasi `X-Idempotency-Key` dengan payload sama, dan `409 IDEMPOTENCY_KEY_REUSED` dengan payload berbeda.
5. **Seam Database, RLS, & Realtime (`tests/security/rls/`):** `anon` gagal baca/tulis tabel `public`, `status_logs` gagal di-`UPDATE`/`DELETE`, `cost_approvals` terminal gagal di-`UPDATE`, dan `anon` gagal `INSERT` ke `realtime.messages`.

---

## 8. Ketahanan Data & Cadangan Demo Final Day (Flowchart 3 MODUL 2)

1. **Realtime Privat Online:** Mutasi API / RPC → commit PostgreSQL → trigger `AFTER` `status_logs` → Broadcast server ke channel privat `workshop:<id>` dan `ticket:<token>`.
2. **Auto-Reconnect & Resync:** Saat koneksi pulih atau `CHANNEL_ERROR`, client memanggil `GET /api/tickets` atau `GET /api/public/track/[token]`.
3. **Idempotent Retry (`X-Idempotency-Key`):** Mencegah duplikasi tiket saat sinyal bengkel putus-nyambung.
4. **Synthetic Seed Data (`supabase/seed.sql`):** Menyediakan data sintetis lengkap lintas 6 status aktif untuk demo Semifinal (**30 Nov 2026**) dan cadangan Final Day (**19 Des 2026**) tanpa PII asli.

---

## 9. Non-Functional Requirements & Kriteria Selesai Backend

- **Performa Intake:** Latency API `POST /api/tickets` `< 400 ms` (p95) mendukung target mekanik `< 30 detik`.
- **Privasi & Minimisasi Data:** Nol kredensial pembayaran, nol GPS, nol `customer_whatsapp` di endpoint publik, event Broadcast, maupun log server.
- **Rate Limiting:** Pembatasan request per IP pada `/api/auth/login` dan `/api/public/track/[token]*` (`429 RATE_LIMITED`).
- **Definition of Done (DoD) Backend MVP v1:**
  - [ ] Migrasi SQL V2.1 (6 perbaikan DDL + `queue_date` WIB + RPC transaksional + trigger immutability + RLS `realtime.messages`) berjalan bersih dari nol beserta `seed.sql`.
  - [ ] Seluruh endpoint scope `MVP v1` sesuai 100% dengan `docs/openapi.yaml`.
  - [ ] `npm run lint && npm run typecheck && CI=true npm test` lulus 100%.
  - [ ] Audit independen `qa-auditor` menghasilkan verdict `LOLOS` (0 temuan TINGGI/SEDANG) sebelum klaim `[IMPLEMENTED / MVP v1]` dicantumkan pada dokumen submission.

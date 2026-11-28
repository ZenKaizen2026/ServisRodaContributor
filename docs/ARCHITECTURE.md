# ARCHITECTURE.md — Arsitektur Backend ServisRoda (V2.1)

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team (STACK 2026 by GDGoC ITB)  
**Fase:** Fase 1 (`T02` — Beku sebelum Gate 1)  
**Referensi Kanonik:** `docs/PRD_BACKEND_SERVISRODA.md` (v2.1), `docs/modul/MODUL2_*`, `docs/modul/MODUL3_*`, `docs/.agents/AGENTS.md`

> **Kebijakan Kejujuran Label & Ruang Lingkup:** Seluruh fitur target MVP v1 diberi status `MVP v1 Target` sampai lulus audit QA Fase 5 (baru boleh diklaim `[IMPLEMENTED / MVP v1]`). Fitur `T12` ditandai `[PLANNED / SEMIFINAL-FINAL]`. **Nol API AI** (tidak ada LLM, OCR kamera, voice call, atau sentiment analysis) di seluruh kontrak maupun arsitektur.

---

## 1. Arsitektur Sistem Keseluruhan (Ports & Adapters / Deep Modules)

Frontend, Route Handlers, dan tiga modul domain paralel diisolasi melalui **Port Interfaces (`src/contracts/ports.ts`)** dan skema **Zod + OpenAPI 3.1** tunggal sehingga tidak ada ketergantungan silang antar-branch pada Fase 3.

```mermaid
flowchart TB
    subgraph CLIENT["Client Layer (Browser — Di Luar Wilayah Agent BE)"]
        FE_STAFF["Workshop UI<br/>(Login, Intake <30s, Queue Board)"]
        FE_CUST["Customer Live Tracker<br/>(/track/[token], Cost Approval)"]
        SDK["src/shared/api-client/<br/>(Typed Fetch + Mock Mode)"]
    end

    subgraph NEXT["Next.js App Router (Server Boundary)"]
        PROXY["src/proxy.ts / middleware.ts<br/>(@supabase/ssr Session Refresh)"]
        API_AUTH["/api/auth/{login,logout}<br/>(be-database)"]
        API_CORE["/api/health, /api/tickets/**,<br/>/api/public/track/[token]<br/>(be-core-api)"]
        API_APP["/api/tickets/[id]/approvals,<br/>/api/public/track/[token]/approvals/[id]<br/>(be-realtime-approval)"]
    end

    subgraph MODULES["Deep Modules (Hanya Impor src/contracts/*)"]
        MOD_TKT["tickets/<br/>(7-State FSM, Sanitizer, Service)"]
        MOD_APP["approvals/<br/>(ACID Approval Service)"]
        MOD_WA["notifications/<br/>(E.164 & wa.me Builder)"]
        MOD_RT["realtime/<br/>(BroadcastEventSchema Guard)"]
    end

    subgraph PORTS["Kontrak Port Tunggal (src/contracts/ports.ts)"]
        P_AUTH["StaffAuthPort"]
        P_TKT["TicketRepoPort"]
        P_RPC["ApprovalRpcPort"]
        P_WA["WaLinkBuilderPort"]
        P_RT["RealtimePublisherPort"]
        P_RL["RateLimiterPort"]
    end

    subgraph ADAPTERS["Concrete Adapters & Composition (src/server/db + container.ts)"]
        DB_ADAPTER["Supabase SSR + Admin Adapters<br/>(be-database)"]
        CONTAINER["src/server/container.ts<br/>(Wiring di Fase 4 oleh koordinator)"]
    end

    subgraph SUPA["Supabase Platform (PostgreSQL 15+ & Realtime)"]
        PG[("PostgreSQL public + private<br/>8 Tabel V2.1, 2 ACID RPC, Triggers, Strict RLS")]
        RT["Supabase Private Broadcast<br/>(SELECT-Only realtime.messages:<br/>workshop:id & ticket:token)"]
    end

    FE_STAFF --> SDK
    FE_CUST --> SDK
    SDK -- "HTTP JSON" --> PROXY
    PROXY --> API_AUTH
    PROXY --> API_CORE
    PROXY --> API_APP

    API_CORE --> MOD_TKT
    API_APP --> MOD_APP
    MOD_TKT --> P_AUTH & P_TKT & P_WA & P_RT & P_RL
    MOD_APP --> P_AUTH & P_RPC & P_WA & P_RT & P_RL

    P_WA -. "impl" .-> MOD_WA
    P_RT -. "impl" .-> MOD_RT
    P_AUTH & P_TKT & P_RPC -. "impl" .-> DB_ADAPTER
    CONTAINER --> DB_ADAPTER & MOD_TKT & MOD_APP & MOD_WA & MOD_RT

    API_AUTH --> DB_ADAPTER
    DB_ADAPTER -- "getUser()/getClaims() & RLS / service_role RPC" --> PG
    MOD_RT -- "SUPABASE_SECRET_KEY Broadcast (Zero PII)" --> RT
    RT -. "Receive-Only ({ config: { private: true } })" .-> FE_STAFF
    RT -. "Receive-Only ({ config: { private: true } })" .-> FE_CUST
```

---

## 2. Pemetaan Arsitektur terhadap Flowchart 1–3 (`MODUL 2`)

### 2.1 Flowchart 1 — End-to-End Service Lifecycle (`MVP v1 Target`)
1. **Persistent Staff Auth (`POST /api/auth/login`, `logout`):** Mekanik login 1x di perangkat HP bengkel; cookie `@supabase/ssr` bertahan 30 hari dan diverifikasi server via `getUser()`/`getClaims()` (dilarang `getSession()`).
2. **Intake `< 30 Detik` (`POST /api/tickets`):** Validasi Zod (`license_plate`, `customer_whatsapp`, `complaint`, `customer_name_initial?`), normalisasi plat & E.164, header `X-Idempotency-Key` (jika sama dengan plat identik mengembalikan tiket lama; jika plat berbeda ditolak `409 IDEMPOTENCY_KEY_REUSED`), nomor antrean harian WIB *atomic*, kode `SR-YYYYMMDD-XXXX`, token 128-bit hex, log awal `NULL -> ANTRE`, dan `wa_link` siap kirim.
3. **Workshop Board & 7-State FSM (`GET /api/tickets`, `PATCH /api/tickets/[id]/status`, `POST /api/tickets/[id]/items`):**
   - Mendukung *optimistic concurrency* (`expected_current_status` → `409 STALE_TICKET_STATE`).
   - Memblokir bypass manual `MENUNGGU_APPROVAL_BIAYA -> DIKERJAKAN` selama masih ada approval `pending` (`409 PENDING_APPROVAL_UNRESOLVED`, `allowed_next_statuses = []`).
   - Mengunci penambahan `ticket_items` (`409 TICKET_LOCKED`) saat tiket berstatus `SELESAI`, `DIAMBIL`, atau `DIBATALKAN`.
   - **Klarifikasi Ruang Lingkup `DIBATALKAN`:** Nilai `DIBATALKAN` sudah tersedia pada PostgreSQL ENUM `ticket_status`, trigger DB, dan guard `TICKET_LOCKED` sejak MVP v1; namun alur transisi operasional `ANTRE -> DIBATALKAN` bertanda **`[PLANNED / SEMIFINAL-FINAL]` (`T12`)**, sehingga pada MVP v1 `getAllowedNextStatuses('ANTRE')` hanya mengembalikan `['DIKERJAKAN']` dan `PATCH` ke `DIBATALKAN` ditolak `409 INVALID_STATUS_TRANSITION` hingga fase `T12` diaktifkan.
4. **Public Tracker Tanpa Login (`GET /api/public/track/[token]`):** Dieksekusi server-side via `SUPABASE_SECRET_KEY`, dilindungi `RateLimiterPort` (`429 RATE_LIMITED`), mengembalikan `PublicTicketDto` dengan `license_plate_masked` (`BE **** AB`) dan **nol** `customer_whatsapp`.

### 2.2 Flowchart 2 — Cost Approval & Exception Handling (`MVP v1 Target`)
1. **Pengajuan (`POST /api/tickets/[id]/approvals`):** Memanggil `ApprovalRpcPort.createCostApprovalAtomic` (`private.create_cost_approval_atomic`) untuk mengunci tiket (`FOR UPDATE`), memastikan status `DIKERJAKAN` & belum ada `pending` (`409 PENDING_APPROVAL_EXISTS`), menyisipkan `cost_approvals`, memindah status tiket ke `MENUNGGU_APPROVAL_BIAYA`, lalu mengembalikan `approval_url` (`/track/<token>#approval`) + `wa_link` dan menyiarkan `ticket.updated` + `queue.changed`.
2. **Keputusan Pelanggan (`POST /api/public/track/[token]/approvals/[approvalId]`):** Dilindungi `RateLimiterPort`, memanggil `ApprovalRpcPort.decideCostApprovalAtomic` (`private.decide_cost_approval_atomic`). Ketidakcocokan pasangan `token` + `approvalId` mengembalikan `404 NOT_FOUND` (anti-IDOR). Double-click atau keputusan ulang pada status `approved`/`rejected` mengembalikan `409 APPROVAL_ALREADY_DECIDED`. Jika sukses, menyiarkan `approval.decided` & `queue.changed` ke `workshop:<workshop_id>` serta `ticket.updated` ke `ticket:<token>`.
3. **Anti-Silent Approval:** Status `pending` **tidak pernah** berubah otomatis menjadi `approved` akibat timeout. Pengingat berkala (`service_reminders`) dijadwalkan untuk `[PLANNED / SEMIFINAL-FINAL]` (`T12`).

### 2.3 Flowchart 3 — Data Synchronization & 5-Tier Fallback
1. **Tier 1 (`MVP v1 Target`):** Private Receive-Only Broadcast ke `ticket:<tracking_token>` (`ticket.updated`) dan `workshop:<workshop_id>` (`queue.changed`, `approval.decided`). Kegagalan Broadcast dicatat tanpa PII dan tidak menggagalkan transaksi HTTP yang sudah ter-commit.
2. **Tier 2 (`MVP v1 Target`):** Auto-reconnect channel + fallback polling 15 detik di sisi client ke `GET /api/tickets` / `GET /api/public/track/[token]`.
3. **Tier 3 (`[PLANNED / SEMIFINAL-FINAL]`):** Antrean lokal browser (IndexedDB/LocalStorage) yang disinkronkan dengan `X-Idempotency-Key`.
4. **Tier 4 (`MVP v1 Target`):** `supabase/seed.sql` dengan data sintetis bebas PII untuk demo Semifinal & cadangan Final Day.
5. **Tier 5 (Prosedural):** Paper fallback manual.

---

## 3. ERD V2.1 (8 Tabel) & Perbaikan 6 Bug DDL MODUL 3

```mermaid
erDiagram
    workshops ||--o{ workshop_members : "has staff"
    workshops ||--o{ mechanics : "employs"
    workshops ||--o{ service_tickets : "owns"
    mechanics ||--o{ service_tickets : "assigned optional"
    service_tickets ||--o{ ticket_items : "contains 1:N"
    service_tickets ||--o{ cost_approvals : "requests"
    service_tickets ||--o{ status_logs : "audits append-only"
    service_tickets ||--o{ service_reminders : "schedules [PLANNED]"

    workshops {
        uuid id PK
        text name
        text phone
        text address
        text whatsapp_number
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    workshop_members {
        uuid id PK
        uuid workshop_id FK
        uuid user_id FK "auth.users(id)"
        text role "owner | admin | mechanic"
        timestamptz created_at
    }

    mechanics {
        uuid id PK
        uuid workshop_id FK
        text name
        text phone
        text whatsapp_number
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    service_tickets {
        uuid id PK
        uuid workshop_id FK
        uuid mechanic_id FK "NULLABLE ON DELETE SET NULL"
        text ticket_code UK
        date queue_date "WIB Asia/Jakarta"
        integer queue_number "UNIQUE(workshop_id, queue_date, queue_number)"
        text idempotency_key "Partial UK(workshop_id, idempotency_key)"
        text license_plate
        text customer_whatsapp
        text customer_name_initial
        text complaint
        ticket_status ticket_status
        text tracking_token UK "32-char 128-bit hex"
        numeric additional_cost_amount "NUMERIC(12,2)"
        text additional_cost_description
        timestamptz created_at
        timestamptz updated_at
        timestamptz ready_at
        timestamptz picked_up_at
    }

    ticket_items {
        uuid id PK
        uuid service_ticket_id FK
        text item_name
        integer quantity
        numeric price
        timestamptz created_at
    }

    cost_approvals {
        uuid id PK
        uuid service_ticket_id FK
        numeric additional_cost_amount "NUMERIC(12,2)"
        text description
        approval_status approval_status "Partial UK 1 pending/ticket"
        timestamptz customer_decided_at
        timestamptz created_at
    }

    status_logs {
        uuid id PK
        uuid service_ticket_id FK
        ticket_status previous_status
        ticket_status new_status
        text changed_by
        text changed_at_note
        timestamptz created_at
    }

    service_reminders {
        uuid id PK
        uuid service_ticket_id FK
        text reminder_type
        timestamptz scheduled_at
        boolean is_sent
        timestamptz created_at
    }
```

### 3.1 Ringkasan 6 Perbaikan Bug DDL MODUL 3 + Indeks Parsial
1. **Nullable `mechanic_id`:** `service_tickets.mechanic_id UUID REFERENCES public.mechanics(id) ON DELETE SET NULL` (menghapus kontradiksi `NOT NULL` + `ON DELETE SET NULL`).
2. **`generate_ticket_code()`:** Menghapus deklarasi `counter INTEGER` yang salah diisi `to_char(...)` di MODUL 3; memakai tanggal WIB `(now() AT TIME ZONE 'Asia/Jakarta')`.
3. **`pgcrypto` & Token 128-bit Hex:** `CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;` dan `encode(extensions.gen_random_bytes(16), 'hex')` (32 karakter hex URL-safe).
4. **Tipe Biaya Konsisten:** `service_tickets.additional_cost_amount` diseragamkan menjadi `NUMERIC(12,2)` (selaras dengan `cost_approvals.additional_cost_amount`).
5. **Kolom `queue_date` WIB & Advisory Lock:**
   - `queue_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date)` + `CONSTRAINT uq_service_tickets_workshop_queue_date_number UNIQUE (workshop_id, queue_date, queue_number)` (mencegah reset antrean pukul 07:00 WIB dan bebas error indeks non-`IMMUTABLE` `42P17`).
   - `get_next_queue_number(p_workshop_id UUID)` memanggil `PERFORM pg_advisory_xact_lock(hashtext('queue:' || p_workshop_id::text || ':' || ((now() AT TIME ZONE 'Asia/Jakarta')::date)::text));` dan memperbaiki signature `COMMENT ON FUNCTION public.get_next_queue_number(UUID)`.
   - Ditambah dua *partial unique indexes*:
     - `CREATE UNIQUE INDEX uq_service_tickets_idempotency ON public.service_tickets (workshop_id, idempotency_key) WHERE idempotency_key IS NOT NULL;`
     - `CREATE UNIQUE INDEX uq_cost_approvals_one_pending ON public.cost_approvals (service_ticket_id) WHERE approval_status = 'pending';`
6. **Pemisahan Trigger Validasi (`BEFORE`), Audit (`AFTER`), & Immutability:**
   - `validate_ticket_status_transition()` (`BEFORE UPDATE ON public.service_tickets`): menolak transisi di luar matriks 7-state, menolak keluar dari `MENUNGGU_APPROVAL_BIAYA` jika masih ada baris `cost_approvals` berstatus `'pending'`, serta mengisi `ready_at = now()` (`SELESAI`) dan `picked_up_at = now()` (`DIAMBIL`).
   - `log_status_change()` (`AFTER INSERT OR UPDATE ON public.service_tickets`): mencatat log awal `NULL -> ANTRE` saat `INSERT` dan perubahan status valid saat `UPDATE` (bebas error FK `23503`).
   - `prevent_status_logs_mutation()` (`BEFORE UPDATE OR DELETE ON public.status_logs`): selalu melempar exception (*strict append-only*).
   - `enforce_cost_approval_immutability()` (`BEFORE UPDATE OR DELETE ON public.cost_approvals`): menolak `DELETE` selalu dan menolak `UPDATE` ketika `OLD.approval_status IN ('approved', 'rejected')`.

### 3.2 Pencegahan Duplikasi `status_logs` antara Trigger & RPC
Karena `log_status_change()` berjalan `AFTER INSERT OR UPDATE` pada `service_tickets`, penyisipan manual ke `status_logs` di dalam `private.decide_cost_approval_atomic` akan menghasilkan **2 baris log** untuk 1 keputusan pelanggan jika tidak disinkronkan. **Aturan tunggal arsitektur:**
- `log_status_change()` adalah **penulis tunggal** tabel `public.status_logs`.
- Sebelum melakukan `UPDATE public.service_tickets SET ticket_status = ...`, fungsi RPC maupun layanan status mengatur GUC lokal transaksi (`is_local = true`):
  ```sql
  PERFORM set_config('app.status_log_actor', v_actor, true);
  PERFORM set_config('app.status_log_note', v_note, true);
  ```
- `log_status_change()` membaca `COALESCE(NULLIF(current_setting('app.status_log_actor', true), ''), COALESCE(NEW.mechanic_id::text, 'system'))` dan `COALESCE(NULLIF(current_setting('app.status_log_note', true), ''), <default_note>)`.
- Dengan cara ini `private.decide_cost_approval_atomic` mencatat keputusan eksplisit pelanggan (`"Pelanggan menyetujui biaya tambahan Rp..."` / `"Pelanggan menolak biaya tambahan Rp..."`) ke dalam **tepat 1 baris `status_logs`**, tanpa duplikasi!

---

## 4. Kontrak 2 ACID RPC di Skema `private`

Kedua fungsi menggunakan `SECURITY DEFINER SET search_path = ''`, mengunci baris dengan `SELECT ... FOR UPDATE`, dan hak eksekusi dibatasi:
`REVOKE ALL ON FUNCTION private.<fn>(...) FROM PUBLIC, anon, authenticated; GRANT EXECUTE ON FUNCTION private.<fn>(...) TO service_role;`

1. **`private.create_cost_approval_atomic`**
   ```sql
   CREATE OR REPLACE FUNCTION private.create_cost_approval_atomic(
       p_ticket_id UUID,
       p_workshop_id UUID,
       p_amount NUMERIC(12,2),
       p_description TEXT,
       p_actor TEXT
   ) RETURNS TABLE (
       approval_id UUID,
       service_ticket_id UUID,
       additional_cost_amount NUMERIC(12,2),
       description TEXT,
       approval_status public.approval_status,
       customer_decided_at TIMESTAMPTZ,
       approval_created_at TIMESTAMPTZ,
       ticket_status public.ticket_status,
       workshop_id UUID,
       tracking_token TEXT,
       customer_whatsapp TEXT,
       ticket_code TEXT,
       queue_date DATE,
       queue_number INTEGER,
       license_plate TEXT,
       workshop_name TEXT,
       workshop_address TEXT,
       updated_at TIMESTAMPTZ
   )
   ```
   *Invarian:* Mengunci baris `service_tickets` (`FOR UPDATE`) serta mengambil `name` dan `address` dari `public.workshops` yang terhubung, mengecek keberadaan (`not_found`), kepemilikan bengkel (`forbidden`), status wajib `'DIKERJAKAN'` (`invalid_status_transition`), belum ada approval `'pending'` (`pending_approval_exists`), menyisipkan `cost_approvals`, memperbarui `service_tickets` (`ticket_status = 'MENUNGGU_APPROVAL_BIAYA'`, `additional_cost_amount`, `additional_cost_description`) dengan GUC `app.status_log_actor`/`note`, dan mengembalikan seluruh metadata server-internal (`queue_date`, `queue_number`, `workshop_address`, `updated_at`, dll.) yang dibutuhkan `be-realtime-approval` untuk `approval_url`, `wa_link`, serta Broadcast (`ticket.updated` & `queue.changed`) tanpa kueri ke `TicketRepoPort`.

2. **`private.decide_cost_approval_atomic`**
   ```sql
   CREATE OR REPLACE FUNCTION private.decide_cost_approval_atomic(
       p_tracking_token TEXT,
       p_approval_id UUID,
       p_decision public.approval_status
   ) RETURNS TABLE (
       approval_id UUID,
       approval_status public.approval_status,
       customer_decided_at TIMESTAMPTZ,
       ticket_status public.ticket_status,
       workshop_id UUID,
       ticket_id UUID,
       ticket_code TEXT,
       queue_date DATE,
       queue_number INTEGER,
       tracking_token TEXT,
       updated_at TIMESTAMPTZ
   )
   ```
   *Invarian:* Memvalidasi `p_decision IN ('approved', 'rejected')`, mengunci join `cost_approvals` + `service_tickets` berdasarkan `p_approval_id` dan `p_tracking_token` (`FOR UPDATE`). Jika pasangan tidak cocok → `not_found` (`404` anti-IDOR). Jika `approval_status <> 'pending'` → `approval_already_decided` (`409`). Memperbarui `cost_approvals` (`approval_status = p_decision`, `customer_decided_at = now()`), mengatur GUC `app.status_log_actor = 'customer'` & catatan keputusan eksplisit, lalu mengubah `service_tickets.ticket_status = 'DIKERJAKAN'` dan mengembalikan `queue_date`, `queue_number`, serta `updated_at` agar `be-realtime-approval` dapat langsung menyiarkan `approval.decided`, `queue.changed`, dan `ticket.updated` tanpa menyentuh `TicketRepoPort`.

---

## 5. Keamanan RLS & Private Receive-Only Realtime

1. **Tabel `public` (8 Tabel):**
   - `ALTER TABLE public.<tabel> ENABLE ROW LEVEL SECURITY;` pada seluruh 8 tabel.
   - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;`
   - **Zero `anon` Grants:** Peran `anon` tidak menerima `SELECT`/`INSERT`/`UPDATE`/`DELETE` pada tabel apa pun di `public`.
   - **Minimal `authenticated` Grants:** `SELECT` pada `workshops`, `workshop_members`, `mechanics`, `status_logs`; `SELECT, INSERT, UPDATE` pada `service_tickets`; `SELECT, INSERT` pada `ticket_items`, `cost_approvals`; `SELECT` pada `service_reminders`. **Nol `DELETE`** di seluruh tabel dan **nol `UPDATE`** pada `status_logs` & `cost_approvals`.
2. **Helper Non-Ekspos (`private`):**
   - `private.is_workshop_member(p_workshop_id UUID) RETURNS BOOLEAN` (`SECURITY DEFINER SET search_path = ''`, mengecek `EXISTS (SELECT 1 FROM public.workshop_members WHERE workshop_id = p_workshop_id AND user_id = (select auth.uid()))`; `GRANT EXECUTE TO authenticated`).
   - `private.ticket_token_exists(p_token TEXT) RETURNS BOOLEAN` (`SECURITY DEFINER SET search_path = ''`, hanya mengembalikan `BOOLEAN`; `GRANT EXECUTE TO anon, authenticated`).
3. **Policy `realtime.messages` (`SELECT`-Only):**
   - **JANGAN PERNAH** menjalankan `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;` (tabel milik internal Supabase; memicu error `42501`).
   - Nonaktifkan *Allow public access* pada konfigurasi Realtime.
   - Policy `FOR SELECT` saja (nol `FOR INSERT` untuk `anon`/`authenticated`):
     - `ticket:%` (`TO anon, authenticated`): `realtime.messages.extension = 'broadcast' AND realtime.topic() LIKE 'ticket:%' AND (select private.ticket_token_exists(split_part(realtime.topic(), ':', 2)))`
     - `workshop:%` (`TO authenticated`): `realtime.messages.extension = 'broadcast' AND realtime.topic() LIKE 'workshop:%' AND split_part(realtime.topic(), ':', 2) ~* '^[0-9a-f-]{36}$' AND (select private.is_workshop_member(split_part(realtime.topic(), ':', 2)::uuid))`

---

## 6. Kontrak Port (`src/contracts/ports.ts`) & Seams Pengujian TDD

Enam port murni TypeScript (5 port inti + 1 `RateLimiterPort`) membebaskan 3 worker Fase 3 dari impor silang:

| Port Interface | Implementer (Fase 3) | Konsumen (Fase 3) | Seam TDD Wajib |
|---|---|---|---|
| `StaffAuthPort` | `be-database` (`src/server/db/staff-auth.ts`) | `be-core-api`, `be-realtime-approval` | Verifikasi `getUser()`/`getClaims()`, 401 saat sesi kosong, 403 non-member |
| `TicketRepoPort` | `be-database` (`src/server/db/ticket-repo.ts`) | `be-core-api` | Idempotency hit/conflict, `STALE_TICKET_STATE`, `TICKET_LOCKED`, `getPublicTicketByToken` |
| `ApprovalRpcPort` | `be-database` (`src/server/db/approval-rpc-repo.ts`) | `be-realtime-approval` | Atomic `FOR UPDATE`, `PENDING_APPROVAL_EXISTS`, `404` anti-IDOR, `APPROVAL_ALREADY_DECIDED` |
| `WaLinkBuilderPort` | `be-realtime-approval` (`src/server/modules/notifications/`) | `be-core-api`, `be-realtime-approval` | Normalisasi E.164 (`08`/`+62`/`628` → `628...`), 4 template URL-encoded (`#approval`, alamat bengkel) |
| `RealtimePublisherPort` | `be-realtime-approval` (`src/server/modules/realtime/`) | `be-core-api`, `be-realtime-approval` | Validasi `.strict()` `BroadcastEventSchema` (tolak PII), kegagalan publish non-blocking |
| `RateLimiterPort` | Shared in-memory/adapter seam (default stub di modul atau wired di `container.ts`) | `be-core-api`, `be-realtime-approval`, `be-database` (`/auth/login`) | Limit per IP untuk `/api/auth/login`, `/api/public/track/[token]*` (`429 RATE_LIMITED`) |

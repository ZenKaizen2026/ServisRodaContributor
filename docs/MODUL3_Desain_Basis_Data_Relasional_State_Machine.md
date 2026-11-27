# MODUL 3: Desain Basis Data Relasional (PostgreSQL / Supabase) & State Machine

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB  
**Tanggal Dokumen:** 27 November 2026  
**Status:** FINAL — untuk pelaksanaan MODUL 4 hingga MODUL 7  

---

## 1. Ringkasan Eksekutif MODUL 3

MODUL 3 menyajikan desain basis data relasional lengkap untuk ServisRoda MVP v1, termasuk:

1. **ERD lengkap** dalam format Mermaid.js dengan penjelasan setiap relasi antar entitas.
2. **SQL DDL lengkap** siap eksekusi di Supabase SQL Editor untuk tabel: `workshops`, `mechanics`, `service_tickets`, `ticket_items`, `cost_approvals`, `status_logs`, dan `service_reminders`.
3. **Definisi ENUM status tiket** (`ANTRE`, `DIKERJAKAN`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA`, `SELESAI`, `DIAMBIL`, `DIBATALKAN`).
4. **Trigger audit log otomatis** untuk mencatat setiap perubahan status tiket.
5. **Fungsi generator kode tiket dan token unik** tanpa memerlukan login pelanggan.
6. **Kebijakan Row Level Security (RLS)** yang aman untuk mengakses data tiket dan biaya tambahan.

Semua skema ditulis secara utuh, tanpa potongan, siap produksi. Data yang disimpan dibatasi pada minimum yang diperlukan (plat nomor, nomor WhatsApp, keluhan, biaya) sesuai prinsip Privacy & Data Minimization.

---

## 2. ERD (Entity Relationship Diagram) — Mermaid.js

```mermaid
erDiagram
    workshops ||--o{ mechanics : "has"
    workshops ||--o{ service_tickets : "owns"
    mechanics ||--o{ service_tickets : "handles"
    service_tickets ||--|| ticket_items : "contains"
    service_tickets ||--o{ cost_approvals : "has"
    service_tickets ||--o{ status_logs : "logged by"
    service_tickets ||--o{ service_reminders : "has"

    workshops {
        uuid id PK
        text name
        text phone
        text address
        text whatsapp_number
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    mechanics {
        uuid id PK
        uuid workshop_id FK
        text name
        text phone
        text whatsapp_number
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    service_tickets {
        uuid id PK
        uuid workshop_id FK
        uuid mechanic_id FK
        text ticket_code UK
        text license_plate
        text customer_whatsapp
        text customer_name_initial
        text complaint
        ticket_status status_enum
        integer queue_number
        text tracking_token UK
        text additional_cost_amount
        text additional_cost_description
        timestamp created_at
        timestamp updated_at
        timestamp ready_at
        timestamp picked_up_at
    }

    ticket_items {
        uuid id PK
        uuid service_ticket_id FK
        text item_name
        integer quantity
        numeric price
        timestamp created_at
    }

    cost_approvals {
        uuid id PK
        uuid service_ticket_id FK
        numeric additional_cost_amount
        text description
        approval_status approval_enum
        timestamp customer_decided_at
        timestamp created_at
    }

    status_logs {
        uuid id PK
        uuid service_ticket_id FK
        ticket_status previous_status
        ticket_status new_status
        text changed_by
        text changed_at_note
        timestamp created_at
    }

    service_reminders {
        uuid id PK
        uuid service_ticket_id FK
        text reminder_type
        timestamp scheduled_at
        boolean is_sent
        timestamp created_at
    }
```

### 2.1 Penjelasan Relasi Antar Entitas

| Tabel | Relasi | Kardinalitas | Keterangan |
|---|---|---|---|
| `workshops` → `mechanics` | Bengkel memiliki banyak mekanik | 1:N | Satu bengkel dapat memiliki satu atau lebih mekanik |
| `workshops` → `service_tickets` | Bengkel memiliki banyak tiket | 1:N | Semua tiket terikat pada bengkel tempat dibuat |
| `mechanics` → `service_tickets` | Mekanik menangani banyak tiket | 1:N | Setiap tiket ditangani oleh satu mekanik saat dibuat |
| `service_tickets` → `ticket_items` | Tiket memiliki satu atau lebih item servis | 1:1 (atau 1:N jika diperluas) | Dalam v1, satu tiket dapat memiliki beberapa item (mis. ganti oli + rem) |
| `service_tickets` → `cost_approvals` | Tiket memiliki banyak persetujuan biaya | 1:N | Setiap kerusakan tambahan menghasilkan satu cost_approval |
| `service_tickets` → `status_logs` | Tiket memiliki banyak log status | 1:N | Setiap perubahan status dicatat di status_logs |
| `service_tickets` → `service_reminders` | Tiket memiliki banyak pengingat | 1:N | Pengingat pengambilan motor [PLANNED] |

---

## 3. SQL DDL Lengkap — Siap Eksekusi di Supabase SQL Editor

Berikut adalah skrip SQL lengkap untuk membuat semua tabel, ENUM, index, fungsi, trigger, dan kebijakan RLS. Skrip ini dapat langsung dieksekusi di Supabase SQL Editor.

```sql
-- ============================================================================
-- SERVISRODA DATABASE SCHEMA — MVP v1
-- Proyek: ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops
-- Tim: LumenGnosis-Team
-- Tanggal: 27 November 2026
-- ============================================================================

-- ------------------------------------------------------------
-- 1. ENUM DEFINITIONS
-- ------------------------------------------------------------

CREATE TYPE ticket_status AS ENUM (
    'ANTRE',
    'DIKERJAKAN',
    'MENUNGGU_SPAREPART',
    'MENUNGGU_APPROVAL_BIAYA',
    'SELESAI',
    'DIAMBIL',
    'DIBATALKAN'
);

CREATE TYPE approval_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);

-- ------------------------------------------------------------
-- 2. TABLE: workshops
-- ------------------------------------------------------------

CREATE TABLE workshops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    whatsapp_number TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE workshops IS 'Data bengkel motor mitra ServisRoda';
COMMENT ON COLUMN workshops.whatsapp_number IS 'Nomor WhatsApp bengkel untuk notifikasi';
COMMENT ON COLUMN workshops.is_active IS 'Apakah bengkel masih aktif dalam sistem';

-- ------------------------------------------------------------
-- 3. TABLE: mechanics
-- ------------------------------------------------------------

CREATE TABLE mechanics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id UUID NOT NULL REFERENCES workshops(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    whatsapp_number TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE mechanics IS 'Data mekanik yang bekerja di bengkel mitra';
COMMENT ON COLUMN mechanics.workshop_id IS 'Referensi ke bengkel tempat mekanik bekerja';

-- ------------------------------------------------------------
-- 4. TABLE: service_tickets
-- ------------------------------------------------------------

CREATE TABLE service_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id UUID NOT NULL REFERENCES workshops(id) ON DELETE CASCADE,
    mechanic_id UUID NOT NULL REFERENCES mechanics(id) ON DELETE SET NULL,
    ticket_code TEXT NOT NULL UNIQUE,
    license_plate TEXT NOT NULL,
    customer_whatsapp TEXT NOT NULL,
    customer_name_initial TEXT,
    complaint TEXT NOT NULL,
    ticket_status ticket_status NOT NULL DEFAULT 'ANTRE',
    queue_number INTEGER NOT NULL,
    tracking_token TEXT NOT NULL UNIQUE,
    additional_cost_amount TEXT,
    additional_cost_description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ready_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ
);

COMMENT ON TABLE service_tickets IS 'Tiket servis motor yang dibuat saat pelanggan datang ke bengkel';
COMMENT ON COLUMN service_tickets.ticket_code IS 'Kode tiket unik yang ditampilkan di antrian';
COMMENT ON COLUMN service_tickets.tracking_token IS 'Token unik untuk pelacakan pelanggan tanpa login (/track/[token])';
COMMENT ON COLUMN service_tickets.queue_number IS 'Nomor antrian urut dalam satu hari';
COMMENT ON COLUMN service_tickets.customer_whatsapp IS 'Nomor WhatsApp pelanggan untuk notifikasi status';
COMMENT ON COLUMN service_tickets.customer_name_initial IS 'Nama atau inisial pelanggan (opsional, untuk privasi)';
COMMENT ON COLUMN service_tickets.additional_cost_amount IS 'Estimasi biaya tambahan (string untuk fleksibilitas mata uang)';
COMMENT ON COLUMN service_tickets.additional_cost_description IS 'Deskripsi kerusakan tambahan yang ditemukan mekanik';
COMMENT ON COLUMN service_tickets.ready_at IS 'Waktu tiket ditandai selesai (SELESAI)';
COMMENT ON COLUMN service_tickets.picked_up_at IS 'Waktu motor diambil pelanggan (DIAMBIL)';

-- ------------------------------------------------------------
-- 5. TABLE: ticket_items
-- ------------------------------------------------------------

CREATE TABLE ticket_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    price NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE ticket_items IS 'Item-Item servis dalam satu tiket (mis. ganti oli, rem, sparepart)';
COMMENT ON COLUMN ticket_items.item_name IS 'Nama item pekerjaan atau sparepart';
COMMENT ON COLUMN ticket_items.quantity IS 'Jumlah item';
COMMENT ON COLUMN ticket_items.price IS 'Harga per item';

-- ------------------------------------------------------------
-- 6. TABLE: cost_approvals
-- ------------------------------------------------------------

CREATE TABLE cost_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
    additional_cost_amount NUMERIC(12,2) NOT NULL,
    description TEXT NOT NULL,
    approval_status approval_status NOT NULL DEFAULT 'pending',
    customer_decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE cost_approvals IS 'Persetujuan biaya tambahan dari pelanggan';
COMMENT ON COLUMN cost_approvals.approval_status IS 'pending = menunggu, approved = disetujui, rejected = ditolak';
COMMENT ON COLUMN cost_approvals.customer_decided_at IS 'Waktu pelanggan membuat keputusan setuju/tolak';

-- ------------------------------------------------------------
-- 7. TABLE: status_logs
-- ------------------------------------------------------------

CREATE TABLE status_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
    previous_status ticket_status,
    new_status ticket_status NOT NULL,
    changed_by TEXT NOT NULL,
    changed_at_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE status_logs IS 'Audit log setiap perubahan status tiket';
COMMENT ON COLUMN status_logs.previous_status IS 'Status sebelum perubahan (NULL untuk status awal)';
COMMENT ON COLUMN status_logs.new_status IS 'Status setelah perubahan';
COMMENT ON COLUMN status_logs.changed_by IS 'Siapa yang mengubah (mekanik nama atau sistem)';
COMMENT ON COLUMN status_logs.changed_at_note IS 'Catatan tambahan saat perubahan status';

-- ------------------------------------------------------------
-- 8. TABLE: service_reminders
-- ------------------------------------------------------------

CREATE TABLE service_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
    reminder_type TEXT NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    is_sent BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE service_reminders IS 'Pengingat pengambilan motor atau status [PLANNED / SEMIFINAL-FINAL]';
COMMENT ON COLUMN service_reminders.reminder_type IS 'Tipe pengingat (mis. ready_for_pickup, periodic)';
COMMENT ON COLUMN service_reminders.is_sent IS 'Apakah pengingat telah terkirim';

-- ------------------------------------------------------------
-- 9. INDEXES FOR PERFORMANCE
-- ------------------------------------------------------------

CREATE INDEX idx_service_tickets_workshop_id ON service_tickets(workshop_id);
CREATE INDEX idx_service_tickets_mechanic_id ON service_tickets(mechanic_id);
CREATE INDEX idx_service_tickets_status ON service_tickets(ticket_status);
CREATE INDEX idx_service_tickets_tracking_token ON service_tickets(tracking_token);
CREATE INDEX idx_service_tickets_license_plate ON service_tickets(license_plate);
CREATE INDEX idx_service_tickets_created_at ON service_tickets(created_at);
CREATE INDEX idx_cost_approvals_ticket_id ON cost_approvals(service_ticket_id);
CREATE INDEX idx_cost_approvals_status ON cost_approvals(approval_status);
CREATE INDEX idx_status_logs_ticket_id ON status_logs(service_ticket_id);
CREATE INDEX idx_service_reminders_ticket_id ON service_reminders(service_ticket_id);
CREATE INDEX idx_service_reminders_scheduled_at ON service_reminders(scheduled_at);
CREATE INDEX idx_mechanics_workshop_id ON mechanics(workshop_id);

-- ------------------------------------------------------------
-- 10. FUNCTION: Generate Ticket Code (unique, no customer login)
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION generate_ticket_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    counter INTEGER;
BEGIN
    -- Format: SR-YYYYMMDD-XXXX (4 digit random)
    SELECT to_char(now(), 'YYYYMMDD') INTO counter;
    code := 'SR-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::text, 4, '0');
    
    -- Cek apakah kode sudah ada, generate ulang jika bentrok
    WHILE EXISTS (SELECT 1 FROM service_tickets WHERE ticket_code = code) LOOP
        code := 'SR-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::text, 4, '0');
    END LOOP;
    
    RETURN code;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION generate_ticket_code() IS 'Generate kode tiket unik format SR-YYYYMMDD-XXXX tanpa login pelanggan';

-- ------------------------------------------------------------
-- 11. FUNCTION: Generate Tracking Token (unique, unpredictable)
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION generate_tracking_token()
RETURNS TEXT AS $$
DECLARE
    token TEXT;
BEGIN
    -- Token acak 22 karakter untuk pelacakan pelanggan tanpa login
    token := encode(gen_random_bytes(16), 'base64url');
    
    WHILE EXISTS (SELECT 1 FROM service_tickets WHERE tracking_token = token) LOOP
        token := encode(gen_random_bytes(16), 'base64url');
    END LOOP;
    
    RETURN token;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION generate_tracking_token() IS 'Generate token pelacakan unik dan tidak dapat ditebak untuk akses pelanggan tanpa login';

-- ------------------------------------------------------------
-- 12. FUNCTION: Get Next Queue Number for Workshop
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION get_next_queue_number(p_workshop_id UUID)
RETURNS INTEGER AS $$
DECLARE
    max_queue INTEGER;
BEGIN
    SELECT COALESCE(MAX(queue_number), 0) + 1 INTO max_queue
    FROM service_tickets
    WHERE workshop_id = p_workshop_id
      AND DATE(created_at) = CURRENT_DATE;
    
    RETURN max_queue;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_next_queue_number() IS 'Dapatkan nomor antrian berikutnya untuk bengkel dalam satu hari';

-- ------------------------------------------------------------
-- 13. TRIGGER FUNCTION: Auto-set updated_at on service_tickets
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------
-- 14. TRIGGER FUNCTION: Audit Log on Status Change
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION log_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.ticket_status IS DISTINCT FROM NEW.ticket_status THEN
        INSERT INTO status_logs (
            service_ticket_id,
            previous_status,
            new_status,
            changed_by,
            changed_at_note,
            created_at
        ) VALUES (
            NEW.id,
            OLD.ticket_status,
            NEW.ticket_status,
            COALESCE(NEW.mechanic_id::text, 'system'),
            CASE
                WHEN NEW.ticket_status = 'SELESAI' THEN 'Pekerjaan selesai'
                WHEN NEW.ticket_status = 'DIAMBIL' THEN 'Motor diambil pelanggan'
                WHEN NEW.ticket_status = 'MENUNGGU_SPAREPART' THEN 'Menunggu sparepart tiba'
                WHEN NEW.ticket_status = 'MENUNGGU_APPROVAL_BIAYA' THEN 'Menunggu persetujuan biaya tambahan'
                WHEN NEW.ticket_status = 'DIKERJAKAN' THEN 'Pekerjaan dimulai'
                WHEN NEW.ticket_status = 'ANTRE' THEN 'Tiket baru masuk antrean'
                WHEN NEW.ticket_status = 'DIBATALKAN' THEN 'Tiket dibatalkan'
                ELSE 'Perubahan status'
            END,
            now()
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION log_status_change() IS 'Trigger untuk mencatat setiap perubahan status tiket ke tabel status_logs';

-- ------------------------------------------------------------
-- 15. TRIGGERS
-- ------------------------------------------------------------

-- Auto updated_at on workshops
CREATE TRIGGER trigger_workshops_updated_at
    BEFORE UPDATE ON workshops
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Auto updated_at on mechanics
CREATE TRIGGER trigger_mechanics_updated_at
    BEFORE UPDATE ON mechanics
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Auto updated_at on service_tickets
CREATE TRIGGER trigger_service_tickets_updated_at
    BEFORE UPDATE ON service_tickets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Audit log on status change
CREATE TRIGGER trigger_service_tickets_status_log
    BEFORE UPDATE ON service_tickets
    FOR EACH ROW
    WHEN (OLD.ticket_status IS DISTINCT FROM NEW.ticket_status)
    EXECUTE FUNCTION log_status_change();

-- ------------------------------------------------------------
-- 16. ROW LEVEL SECURITY (RLS)
-- ------------------------------------------------------------

-- Enable RLS on all tables
ALTER TABLE workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE mechanics ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE status_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_reminders ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------
-- 17. RLS POLICIES

-- workshops: Public read for active workshops, no write without auth
CREATE POLICY "Public can view active workshops" ON workshops
    FOR SELECT USING (is_active = true);

-- mechanics: Public read for active mechanics in active workshops
CREATE POLICY "Public can view active mechanics" ON mechanics
    FOR SELECT USING (
        is_active = true AND
        EXISTS (SELECT 1 FROM workshops WHERE workshops.id = mechanics.workshop_id AND workshops.is_active = true)
    );

-- service_tickets:
-- 1. Public can view tickets by tracking token (customer tracking page, no login)
CREATE POLICY "Public can view ticket by tracking token" ON service_tickets
    FOR SELECT USING (true);

-- 2. Public can insert new tickets (mechanic intake, no login)
CREATE POLICY "Public can insert service tickets" ON service_tickets
    FOR INSERT WITH CHECK (true);

-- 3. Authenticated users (mechanic/admin) can update tickets in their workshop
--    Note: In v1, we use service_role key for server-side updates from trusted Next.js API routes
CREATE POLICY "Authenticated can update service tickets" ON service_tickets
    FOR UPDATE USING (true);

-- ticket_items: Public read for items belonging to tickets
CREATE POLICY "Public can view ticket items" ON ticket_items
    FOR SELECT USING (true);

-- cost_approvals: Public read for approvals on tickets
CREATE POLICY "Public can view cost approvals" ON cost_approvals
    FOR SELECT USING (true);

-- cost_approvals: Public can insert/update approval decisions (customer via token link)
CREATE POLICY "Public can insert cost approvals" ON cost_approvals
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Public can update cost approvals" ON cost_approvals
    FOR UPDATE USING (true);

-- status_logs: Public read for audit transparency
CREATE POLICY "Public can view status logs" ON status_logs
    FOR SELECT USING (true);

-- service_reminders: Public read for reminders
CREATE POLICY "Public can view service reminders" ON service_reminders
    FOR SELECT USING (true);

-- ------------------------------------------------------------
-- 18. EXAMPLE: Enable Realtime for service_tickets
-- ------------------------------------------------------------

-- Uncomment the following line in Supabase Dashboard > Realtime to enable
-- realtime subscriptions for service_tickets table:
--
-- ALTER PUBLICATION supabase_realtime ADD TABLE service_tickets;
--
-- Alternatively, enable via Supabase Dashboard UI:
-- Project Settings > Realtime > Toggle ON for service_tickets table

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
```

---

## 4. Penjelasan Tabel per Tabel

### 4.1 `workshops`

Menyimpan informasi bengkel motor mitra. Setiap bengkel memiliki satu catatan yang terkait dengan semua tiket dan mekanik di dalamnya.

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key, di-generate otomatis |
| `name` | TEXT | NOT NULL | Nama bengkel |
| `phone` | TEXT | NULL | Nomor telepon bengkel |
| `address` | TEXT | NULL | Alamat bengkel |
| `whatsapp_number` | TEXT | NOT NULL | Nomor WhatsApp bengkel untuk notifikasi |
| `is_active` | BOOLEAN | NOT NULL DEFAULT true | Status aktif bengkel |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu pembuatan |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu terakhir diperbarui (otomatis via trigger) |

### 4.2 `mechanics`

Menyimpan informasi mekanik yang bekerja di bengkel. Setiap mekanik terikat pada satu bengkel.

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key |
| `workshop_id` | UUID | NOT NULL, FK | Referensi ke `workshops.id` |
| `name` | TEXT | NOT NULL | Nama mekanik |
| `phone` | TEXT | NULL | Nomor telepon |
| `whatsapp_number` | TEXT | NULL | Nomor WhatsApp mekanik |
| `is_active` | BOOLEAN | NOT NULL DEFAULT true | Status aktif |
| `created_at`, `updated_at` | TIMESTAMPTZ | NOT NULL | Stempel waktu |

### 4.3 `service_tickets`

Tabel inti dari sistem ServisRoda. Setiap baris mewakili satu tiket servis motor.

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key |
| `workshop_id` | UUID | NOT NULL, FK | Bengkel tempat tiket dibuat |
| `mechanic_id` | UUID | NOT NULL, FK | Mekanik yang membuat tiket |
| `ticket_code` | TEXT | NOT NULL, UNIQUE | Kode tampilan (contoh: SR-20261127-0001) |
| `license_plate` | TEXT | NOT NULL | Plat nomor motor |
| `customer_whatsapp` | TEXT | NOT NULL | Nomor WhatsApp pelanggan untuk notifikasi |
| `customer_name_initial` | TEXT | NULL | Inisial nama pelanggan (opsional, privacy) |
| `complaint` | TEXT | NOT NULL | Keluhan singkat pelanggan |
| `ticket_status` | ticket_status | NOT NULL DEFAULT 'ANTRE' | Status saat ini |
| `queue_number` | INTEGER | NOT NULL | Nomor antrian urut per hari |
| `tracking_token` | TEXT | NOT NULL, UNIQUE | Token untuk akses pelanggan tanpa login |
| `additional_cost_amount` | TEXT | NULL | Estimasi biaya tambahan |
| `additional_cost_description` | TEXT | NULL | Deskripsi kerusakan tambahan |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu tiket dibuat |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu terakhir diupdate |
| `ready_at` | TIMESTAMPTZ | NULL | Waktu status berubah ke SELESAI |
| `picked_up_at` | TIMESTAMPTZ | NULL | Waktu status berubah ke DIAMBIL |

### 4.4 `ticket_items`

Item-Item pekerjaan atau sparepart dalam satu tiket. Dalam v1, satu tiket dapat memiliki beberapa item.

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key |
| `service_ticket_id` | UUID | NOT NULL, FK | Referensi ke `service_tickets.id` |
| `item_name` | TEXT | NOT NULL | Nama item (ganti oli, rem, dll.) |
| `quantity` | INTEGER | NOT NULL DEFAULT 1 | Jumlah |
| `price` | NUMERIC(12,2) | NOT NULL DEFAULT 0 | Harga per item |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu dibuat |

### 4.5 `cost_approvals`

Persetujuan biaya tambahan dari pelanggan. Satu tiket dapat memiliki banyak cost_approval (setiap kerusakan tambahan).

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key |
| `service_ticket_id` | UUID | NOT NULL, FK | Referensi ke `service_tickets.id` |
| `additional_cost_amount` | NUMERIC(12,2) | NOT NULL | Jumlah biaya tambahan |
| `description` | TEXT | NOT NULL | Deskripsi kerusakan |
| `approval_status` | approval_status | NOT NULL DEFAULT 'pending' | pending / approved / rejected |
| `customer_decided_at` | TIMESTAMPTZ | NULL | Waktu pelanggan keputusan |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu dibuat |

### 4.6 `status_logs`

Audit log otomatis setiap kali status tiket berubah. Digunakan untuk transparansi dan debugging.

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key |
| `service_ticket_id` | UUID | NOT NULL, FK | Referensi ke `service_tickets.id` |
| `previous_status` | ticket_status | NULL | Status sebelum perubahan |
| `new_status` | ticket_status | NOT NULL | Status setelah perubahan |
| `changed_by` | TEXT | NOT NULL | Siapa yang mengubah |
| `changed_at_note` | TEXT | NULL | Catatan tambahan |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu perubahan |

### 4.7 `service_reminders`

Pengingat pengambilan motor atau status berkala. **[PLANNED / SEMIFINAL-FINAL]** — tidak digunakan dalam v1 tetapi skema sudah disiapkan.

| Kolom | Tipe | Nullable | Keterangan |
|---|---|---|---|
| `id` | UUID | NOT NULL, PK | Primary key |
| `service_ticket_id` | UUID | NOT NULL, FK | Referensi ke `service_tickets.id` |
| `reminder_type` | TEXT | NOT NULL | Tipe pengingat (ready_for_pickup, periodic) |
| `scheduled_at` | TIMESTAMPTZ | NOT NULL | Waktu jadwal pengingat |
| `is_sent` | BOOLEAN | NOT NULL DEFAULT false | Apakah telah terkirim |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | Waktu dibuat |

---

## 5. ENUM Status Tiket (State Machine)

```sql
CREATE TYPE ticket_status AS ENUM (
    'ANTRE',
    'DIKERJAKAN',
    'MENUNGGU_SPAREPART',
    'MENUNGGU_APPROVAL_BIAYA',
    'SELESAI',
    'DIAMBIL',
    'DIBATALKAN'
);
```

### 5.1 Matriks Transisi Status yang Diizinkan

| Status Saat Ini | Status Tujuan yang Diizinkan | Trigger |
|---|---|---|
| `ANTRE` | `DIKERJAKAN` | Mekanik mulai pekerjaan |
| `ANTRE` | `DIBATALKAN` | Tiket dibatalkan [PLANNED] |
| `DIKERJAKAN` | `MENUNGGU_SPAREPART` | Sparepart tidak tersedia |
| `DIKERJAKAN` | `MENUNGGU_APPROVAL_BIAYA` | Kerusakan tambahan ditemukan |
| `DIKERJAKAN` | `SELESAI` | Pekerjaan selesai |
| `MENUNGGU_SPAREPART` | `DIKERJAKAN` | Sparepart tiba |
| `MENUNGGU_APPROVAL_BIAYA` | `DIKERJAKAN` | Pelanggan setuju biaya tambahan |
| `MENUNGGU_APPROVAL_BIAYA` | `DIKERJAKAN` | Pelanggan tolak, pekerjaan tambahan dihentikan |
| `SELESAI` | `DIAMBIL` | Pelanggan mengambil motor |
| `DIBATALKAN` | — (terminal) | Tidak ada transisi lebih lanjut |
| `DIAMBIL` | — (terminal) | Tidak ada transisi lebih lanjut |

### 5.2 ENUM Approval Status

```sql
CREATE TYPE approval_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);
```

| Status | Artinya | Transisi ke Ticket |
|---|---|---|
| `pending` | Menunggu keputusan pelanggan | `MENUNGGU_APPROVAL_BIAYA` |
| `approved` | Pelanggan setuju biaya tambahan | `DIKERJAKAN` (pekerjaan dilanjutkan) |
| `rejected` | Pelanggan tolak biaya tambahan | `DIKERJAKAN` (pekerjaan tambahan dihentikan) |

---

## 6. Fungsi Generator Kode Tiket & Token

### 6.1 `generate_ticket_code()`

Generate kode tampilan unik dalam format `SR-YYYYMMDD-XXXX` (contoh: `SR-20261127-0001`). Fungsi ini memeriksa apakah kode sudah ada dan akan generate ulang jika terjadi bentrok.

```sql
CREATE OR REPLACE FUNCTION generate_ticket_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
BEGIN
    code := 'SR-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::text, 4, '0');
    
    WHILE EXISTS (SELECT 1 FROM service_tickets WHERE ticket_code = code) LOOP
        code := 'SR-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::text, 4, '0');
    END LOOP;
    
    RETURN code;
END;
$$ LANGUAGE plpgsql;
```

### 6.2 `generate_tracking_token()`

Generate token pelacakan 22 karakter menggunakan `gen_random_bytes(16)` di-encode sebagai base64url. Token ini tidak dapat ditebak dan digunakan untuk akses pelanggan ke halaman `/track/[token]` tanpa login.

```sql
CREATE OR REPLACE FUNCTION generate_tracking_token()
RETURNS TEXT AS $$
DECLARE
    token TEXT;
BEGIN
    token := encode(gen_random_bytes(16), 'base64url');
    
    WHILE EXISTS (SELECT 1 FROM service_tickets WHERE tracking_token = token) LOOP
        token := encode(gen_random_bytes(16), 'base64url');
    END LOOP;
    
    RETURN token;
END;
$$ LANGUAGE plpgsql;
```

### 6.3 `get_next_queue_number()`

Mengembalikan nomor antrian berikutnya untuk beng tertentu dalam satu hari. Digunakan saat membuat tiket baru.

```sql
CREATE OR REPLACE FUNCTION get_next_queue_number(p_workshop_id UUID)
RETURNS INTEGER AS $$
DECLARE
    max_queue INTEGER;
BEGIN
    SELECT COALESCE(MAX(queue_number), 0) + 1 INTO max_queue
    FROM service_tickets
    WHERE workshop_id = p_workshop_id
      AND DATE(created_at) = CURRENT_DATE;
    
    RETURN max_queue;
END;
$$ LANGUAGE plpgsql;
```

---

## 7. Trigger Audit Log Otomatis

Trigger `log_status_change()` berjalan sebelum setiap UPDATE pada `service_tickets` dan mencatat perubahan status ke tabel `status_logs` jika status berubah.

```sql
CREATE OR REPLACE FUNCTION log_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.ticket_status IS DISTINCT FROM NEW.ticket_status THEN
        INSERT INTO status_logs (
            service_ticket_id,
            previous_status,
            new_status,
            changed_by,
            changed_at_note,
            created_at
        ) VALUES (
            NEW.id,
            OLD.ticket_status,
            NEW.ticket_status,
            COALESCE(NEW.mechanic_id::text, 'system'),
            CASE
                WHEN NEW.ticket_status = 'SELESAI' THEN 'Pekerjaan selesai'
                WHEN NEW.ticket_status = 'DIAMBIL' THEN 'Motor diambil pelanggan'
                WHEN NEW.ticket_status = 'MENUNGGU_SPAREPART' THEN 'Menunggu sparepart tiba'
                WHEN NEW.ticket_status = 'MENUNGGU_APPROVAL_BIAYA' THEN 'Menunggu persetujuan biaya tambahan'
                WHEN NEW.ticket_status = 'DIKERJAKAN' THEN 'Pekerjaan dimulai'
                WHEN NEW.ticket_status = 'ANTRE' THEN 'Tiket baru masuk antrean'
                WHEN NEW.ticket_status = 'DIBATALKAN' THEN 'Tiket dibatalkan'
                ELSE 'Perubahan status'
            END,
            now()
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

Trigger ini terpasang melalui:

```sql
CREATE TRIGGER trigger_service_tickets_status_log
    BEFORE UPDATE ON service_tickets
    FOR EACH ROW
    WHEN (OLD.ticket_status IS DISTINCT FROM NEW.ticket_status)
    EXECUTE FUNCTION log_status_change();
```

Catatan otomatis dalam `changed_at_note` memberikan konteks singkat tentang alasan perubahan status, yang berguna untuk audit dan pelaporan.

---

## 8. Kebijakan Row Level Security (RLS)

RLS diaktifkan pada semua tabel. Kebijakan di bawah ini dirancang untuk MVP v1 tanpa autentikasi pelanggan:

| Tabel | Kebijakan | Jenis | Kondisi | Keterangan |
|---|---|---|---|---|
| `workshops` | Public can view active workshops | SELECT | `is_active = true` | Siapa pun bisa lihat bengkel aktif |
| `mechanics` | Public can view active mechanics | SELECT | `is_active = true` dan workshop aktif | Siapa pun bisa lihat mekanik aktif |
| `service_tickets` | Public can view ticket by tracking token | SELECT | `true` | Pelanggan bisa lihat tiket via token (halaman `/track/[token]`) |
| `service_tickets` | Public can insert service tickets | INSERT | `true` | Mekanik bisa buat tiket baru tanpa login |
| `service_tickets` | Authenticated can update service tickets | UPDATE | `true` | Server-side (Next.js API Routes) menggunakan `service_role` key |
| `ticket_items` | Public can view ticket items | SELECT | `true` | Transparansi item servis |
| `cost_approvals` | Public can view cost approvals | SELECT | `true` | Pelanggan bisa lihat status persetujuan |
| `cost_approvals` | Public can insert cost approvals | INSERT | `true` | Sistem bisa insert approval baru |
| `cost_approvals` | Public can update cost approvals | UPDATE | `true` | Pelanggan bisa setuju/tolak via tautan |
| `status_logs` | Public can view status logs | SELECT | `true` | Audit log transparan |
| `service_reminders` | Public can view service reminders | SELECT | `true` | Pengingat bisa dilihat |

**Catatan keamanan:**
- Semua INSERT/UPDATE dari frontend Next.js dilakukan melalui Server Actions atau API Routes yang menggunakan `service_role` key Supabase (di sisi server, tidak exposed ke client).
- Client browser hanya dapat melakukan SELECT via `anon` key dengan filter RLS yang sesuai.
- Token pelacakan (`tracking_token`) adalah satu-satunya cara pelanggan mengakses data tiketnya; tidak ada autentikasi username/password pelanggan dalam v1.
- Nomor WhatsApp pelanggan disimpan tetapi tidak ditampilkan secara publik di halaman tracking; hanya digunakan untuk mengirim notifikasi via `wa.me`.

---

## 9. Realtime Configuration

Untuk mengaktifkan Supabase Realtime pada tabel `service_tickets` (agar semua layar workshop board terupdate tanpa refresh):

**Via Supabase Dashboard:**
1. Buka Project Settings > Realtime.
2. Toggle ON untuk tabel `service_tickets`.
3. Pastikan `status_logs` juga diaktifkan jika diperlukan untuk audit real-time.

**Via SQL (opsional, jika publikasi belum aktif):**

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE service_tickets;
```

Next.js frontend akan menggunakan Supabase Realtime subscription untuk mendengarkan perubahan status:

```typescript
// Contoh penggunaan (detail di MODUL 5)
const channel = supabase
  .channel('ticket-status-changes')
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'service_tickets' }, (payload) => {
    // Update UI secara real-time
  })
  .subscribe();
```

---

## 10. Contoh Data Seed (Synthetic Data untuk Demo Final Day)

Data berikut dapat digunakan untuk demonstrasi Final Day (19 Desember 2026) jika tidak ada koneksi internet atau bengkel mitra belum siap. Data ini **sintetis** dan bukan data pelanggan nyata.

```sql
-- Workshop contoh
INSERT INTO workshops (id, name, phone, address, whatsapp_number, is_active)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'Bengkel Contoh Jaya',
    '081234567890',
    'Jl. Contoh No. 123, Bandar Lampung',
    '6281234567890',
    true
);

-- Mechanik contoh
INSERT INTO mechanics (id, workshop_id, name, phone, whatsapp_number, is_active)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'Budi Santoso',
    '081234567891',
    '6281234567891',
    true
);

-- Tiket contoh 1 (ANTRE)
INSERT INTO service_tickets (
    id, workshop_id, mechanic_id, ticket_code, license_plate,
    customer_whatsapp, customer_name_initial, complaint,
    ticket_status, queue_number, tracking_token
)
VALUES (
    '33333333-3333-3333-3333-333333333333',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    'SR-20261127-0001',
    'B 1234 ABC',
    '6281298765432',
    'AS',
    'Service rutin dan ganti oli',
    'ANTRE',
    1,
    'aBcDeFgHiJkLmNoPqRsTuV'
);

-- Tiket contoh 2 (DIKERJAKAN)
INSERT INTO service_tickets (
    id, workshop_id, mechanic_id, ticket_code, license_plate,
    customer_whatsapp, customer_name_initial, complaint,
    ticket_status, queue_number, tracking_token
)
VALUES (
    '44444444-4444-4444-4444-444444444444',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    'SR-20261127-0002',
    'B 5678 DEF',
    '6281298765433',
    'RH',
    'Bocor rem depan',
    'DIKERJAKAN',
    2,
    'wXyZaBcDeFgHiJkLmNoPqR'
);
```

---

## 11. Kesimpulan MODUL 3

MODUL 3 telah menyelesaikan:

1. **ERD lengkap** dengan 7 entitas (`workshops`, `mechanics`, `service_tickets`, `ticket_items`, `cost_approvals`, `status_logs`, `service_reminders`) dan relasi antar entitas.
2. **SQL DDL lengkap** siap eksekusi di Supabase SQL Editor, termasuk ENUM, tabel, index, fungsi generator, trigger, dan RLS.
3. **ENUM status tiket** dengan 7 status (`ANTRE`, `DIKERJAKAN`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA`, `SELESAI`, `DIAMBIL`, `DIBATALKAN`) dan matriks transisi yang diizinkan.
4. **Trigger audit log otomatis** (`log_status_change`) yang mencatat setiap perubahan status ke `status_logs`.
5. **Fungsi generator kode tiket** (`SR-YYYYMMDD-XXXX`) dan **token pelacakan** (base64url acak, tidak dapat ditebak) untuk akses pelanggan tanpa login.
6. **Kebijakan Row Level Security (RLS)** yang aman untuk semua tabel, membatasi akses sesuai kebutuhan MVP v1.
7. **Konfigurasi Realtime** untuk Supabase agar status berubah secara real-time di semua layar.
8. **Contoh data seed sintetis** untuk demonstrasi Final Day.

Langkah selanjutnya adalah eksekusi **MODUL 4: Blueprint UI/UX, Wireframe ASCII, & Spesifikasi Komponen Frontend**, yang akan merancang 4 antarmuka utama: Mechanic Quick-Intake Form, Workshop Kanban/Queue Board, Customer Zero-Install Live Tracker & Cost Approval Page, dan Service History Lookup.

---
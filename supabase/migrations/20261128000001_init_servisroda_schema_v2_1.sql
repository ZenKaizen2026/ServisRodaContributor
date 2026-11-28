-- ============================================================================
-- SERVISRODA DATABASE SCHEMA V2.1 — Migration 0001: Core Schema, Functions, Triggers
-- Fixes all 6 MODUL 3 DDL bugs + WIB queue_date + advisory lock + immutability
-- ============================================================================

-- 1. Extensions & Non-Exposed Private Schema
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS private;

-- 2. ENUM Types
CREATE TYPE public.ticket_status AS ENUM (
    'ANTRE',
    'DIKERJAKAN',
    'MENUNGGU_SPAREPART',
    'MENUNGGU_APPROVAL_BIAYA',
    'SELESAI',
    'DIAMBIL',
    'DIBATALKAN'
);

CREATE TYPE public.approval_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);

-- 3. Core Tables (8 Tables)
CREATE TABLE public.workshops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    whatsapp_number TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.workshops IS 'Data bengkel motor mitra ServisRoda';
COMMENT ON COLUMN public.workshops.whatsapp_number IS 'Nomor WhatsApp bengkel untuk notifikasi';

CREATE TABLE public.workshop_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'mechanic')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT uq_workshop_members_workshop_user UNIQUE (workshop_id, user_id)
);

COMMENT ON TABLE public.workshop_members IS 'Pemetaan staf terautentikasi (auth.uid) ke bengkel dan peran';

CREATE TABLE public.mechanics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    whatsapp_number TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.mechanics IS 'Data mekanik yang bekerja di bengkel mitra';

-- Forward-declared generator functions used as defaults on service_tickets
CREATE OR REPLACE FUNCTION public.generate_ticket_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_wib_date TEXT;
    v_code TEXT;
BEGIN
    v_wib_date := pg_catalog.to_char(pg_catalog.now() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD');
    v_code := 'SR-' || v_wib_date || '-' || pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 9000) + 1000)::integer::text, 4, '0');

    WHILE EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.ticket_code = v_code) LOOP
        v_code := 'SR-' || v_wib_date || '-' || pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 9000) + 1000)::integer::text, 4, '0');
    END LOOP;

    RETURN v_code;
END;
$$;

COMMENT ON FUNCTION public.generate_ticket_code() IS 'Generate kode tiket unik format SR-YYYYMMDD-XXXX berdasarkan tanggal WIB (Asia/Jakarta)';

CREATE OR REPLACE FUNCTION public.generate_tracking_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_token TEXT;
BEGIN
    -- 128-bit entropy encoded as 32-char lowercase hex (URL-safe)
    v_token := pg_catalog.encode(extensions.gen_random_bytes(16), 'hex');

    WHILE EXISTS (SELECT 1 FROM public.service_tickets st WHERE st.tracking_token = v_token) LOOP
        v_token := pg_catalog.encode(extensions.gen_random_bytes(16), 'hex');
    END LOOP;

    RETURN v_token;
END;
$$;

COMMENT ON FUNCTION public.generate_tracking_token() IS 'Generate token pelacakan 128-bit hex (32 karakter) untuk akses pelanggan tanpa login';

-- Bug #1 fixed: mechanic_id nullable ON DELETE SET NULL
-- Bug #4 fixed: additional_cost_amount NUMERIC(12,2)
-- Bug #5 fixed: explicit queue_date WIB + UNIQUE (workshop_id, queue_date, queue_number)
CREATE TABLE public.service_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
    mechanic_id UUID REFERENCES public.mechanics(id) ON DELETE SET NULL,
    ticket_code TEXT NOT NULL UNIQUE DEFAULT public.generate_ticket_code(),
    queue_date DATE NOT NULL DEFAULT ((pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date),
    queue_number INTEGER NOT NULL CHECK (queue_number > 0),
    idempotency_key TEXT,
    license_plate TEXT NOT NULL,
    customer_whatsapp TEXT NOT NULL,
    customer_name_initial TEXT,
    complaint TEXT NOT NULL,
    ticket_status public.ticket_status NOT NULL DEFAULT 'ANTRE',
    tracking_token TEXT NOT NULL UNIQUE DEFAULT public.generate_tracking_token(),
    additional_cost_amount NUMERIC(12,2),
    additional_cost_description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    ready_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    CONSTRAINT uq_service_tickets_workshop_queue_date_number UNIQUE (workshop_id, queue_date, queue_number)
);

COMMENT ON TABLE public.service_tickets IS 'Tiket servis motor dengan queue_date WIB dan token pelacakan pelanggan';
COMMENT ON COLUMN public.service_tickets.mechanic_id IS 'Mekanik opsional yang menangani tiket (nullable, ON DELETE SET NULL)';
COMMENT ON COLUMN public.service_tickets.queue_date IS 'Tanggal kalender operasional WIB (Asia/Jakarta) untuk reset antrean harian pukul 00:00 WIB';
COMMENT ON COLUMN public.service_tickets.additional_cost_amount IS 'Estimasi biaya tambahan (NUMERIC(12,2) selaras dengan cost_approvals)';

CREATE TABLE public.ticket_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES public.service_tickets(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.ticket_items IS 'Item jasa atau sparepart dalam satu tiket servis';

CREATE TABLE public.cost_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES public.service_tickets(id) ON DELETE CASCADE,
    additional_cost_amount NUMERIC(12,2) NOT NULL CHECK (additional_cost_amount > 0),
    description TEXT NOT NULL,
    approval_status public.approval_status NOT NULL DEFAULT 'pending',
    customer_decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.cost_approvals IS 'Persetujuan biaya tambahan dari pelanggan (keputusan terminal bersifat immutable)';

CREATE TABLE public.status_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES public.service_tickets(id) ON DELETE CASCADE,
    previous_status public.ticket_status,
    new_status public.ticket_status NOT NULL,
    changed_by TEXT NOT NULL,
    changed_at_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.status_logs IS 'Audit log append-only setiap perubahan status tiket';

CREATE TABLE public.service_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_ticket_id UUID NOT NULL REFERENCES public.service_tickets(id) ON DELETE CASCADE,
    reminder_type TEXT NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    is_sent BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.service_reminders IS 'Pengingat pengambilan motor atau status [PLANNED / SEMIFINAL-FINAL]';

-- 4. Indexes & Partial Unique Indexes
CREATE INDEX idx_workshop_members_user_id ON public.workshop_members(user_id);
CREATE INDEX idx_workshop_members_workshop_id ON public.workshop_members(workshop_id);
CREATE INDEX idx_mechanics_workshop_id ON public.mechanics(workshop_id);
CREATE INDEX idx_service_tickets_workshop_queue_date ON public.service_tickets(workshop_id, queue_date, queue_number);
CREATE INDEX idx_service_tickets_mechanic_id ON public.service_tickets(mechanic_id);
CREATE INDEX idx_service_tickets_status ON public.service_tickets(ticket_status);
CREATE INDEX idx_service_tickets_license_plate ON public.service_tickets(license_plate);
CREATE INDEX idx_service_tickets_created_at ON public.service_tickets(created_at);
CREATE INDEX idx_ticket_items_ticket_id ON public.ticket_items(service_ticket_id);
CREATE INDEX idx_cost_approvals_ticket_id ON public.cost_approvals(service_ticket_id);
CREATE INDEX idx_cost_approvals_status ON public.cost_approvals(approval_status);
CREATE INDEX idx_status_logs_ticket_id ON public.status_logs(service_ticket_id, created_at);
CREATE INDEX idx_service_reminders_ticket_id ON public.service_reminders(service_ticket_id);
CREATE INDEX idx_service_reminders_scheduled_at ON public.service_reminders(scheduled_at);

CREATE UNIQUE INDEX uq_service_tickets_idempotency
    ON public.service_tickets (workshop_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX uq_cost_approvals_one_pending
    ON public.cost_approvals (service_ticket_id)
    WHERE approval_status = 'pending';

-- 5. Queue Number Generator with WIB Date & Advisory Lock (Bug #5 fixed)
CREATE OR REPLACE FUNCTION public.get_next_queue_number(p_workshop_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_today_wib DATE;
    v_next_queue INTEGER;
BEGIN
    v_today_wib := (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtext('queue:' || p_workshop_id::text || ':' || v_today_wib::text)
    );

    SELECT COALESCE(MAX(st.queue_number), 0) + 1
    INTO v_next_queue
    FROM public.service_tickets st
    WHERE st.workshop_id = p_workshop_id
      AND st.queue_date = v_today_wib;

    RETURN v_next_queue;
END;
$$;

COMMENT ON FUNCTION public.get_next_queue_number(UUID) IS 'Menghasilkan nomor antrean harian berikutnya (berbasis tanggal WIB Asia/Jakarta) dengan pg_advisory_xact_lock anti-bentrok';

-- 6. Trigger Functions (Bug #6 fixed: BEFORE validation + AFTER logging + immutability)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_ticket_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_allowed BOOLEAN := false;
BEGIN
    IF OLD.ticket_status IS NOT DISTINCT FROM NEW.ticket_status THEN
        RETURN NEW;
    END IF;

    CASE OLD.ticket_status
        WHEN 'ANTRE' THEN
            v_allowed := NEW.ticket_status IN ('DIKERJAKAN', 'DIBATALKAN');
        WHEN 'DIKERJAKAN' THEN
            v_allowed := NEW.ticket_status IN ('MENUNGGU_SPAREPART', 'MENUNGGU_APPROVAL_BIAYA', 'SELESAI');
        WHEN 'MENUNGGU_SPAREPART' THEN
            v_allowed := NEW.ticket_status = 'DIKERJAKAN';
        WHEN 'MENUNGGU_APPROVAL_BIAYA' THEN
            v_allowed := NEW.ticket_status = 'DIKERJAKAN';
        WHEN 'SELESAI' THEN
            v_allowed := NEW.ticket_status = 'DIAMBIL';
        WHEN 'DIAMBIL' THEN
            v_allowed := false;
        WHEN 'DIBATALKAN' THEN
            v_allowed := false;
        ELSE
            v_allowed := false;
    END CASE;

    IF NOT v_allowed THEN
        RAISE EXCEPTION 'SERVISRODA_INVALID_STATUS_TRANSITION: Transisi dari % ke % tidak diizinkan', OLD.ticket_status, NEW.ticket_status
            USING ERRCODE = 'P0409';
    END IF;

    -- Anti-bypass guard: cannot leave MENUNGGU_APPROVAL_BIAYA while pending approval exists
    IF OLD.ticket_status = 'MENUNGGU_APPROVAL_BIAYA' AND NEW.ticket_status = 'DIKERJAKAN' THEN
        IF EXISTS (
            SELECT 1
            FROM public.cost_approvals ca
            WHERE ca.service_ticket_id = NEW.id
              AND ca.approval_status = 'pending'
        ) THEN
            RAISE EXCEPTION 'SERVISRODA_PENDING_APPROVAL_UNRESOLVED: Tidak dapat keluar dari MENUNGGU_APPROVAL_BIAYA selama masih ada persetujuan biaya berstatus pending'
                USING ERRCODE = 'P0412';
        END IF;
    END IF;

    -- Auto-populate milestone timestamps
    IF NEW.ticket_status = 'SELESAI' AND NEW.ready_at IS NULL THEN
        NEW.ready_at := pg_catalog.now();
    END IF;

    IF NEW.ticket_status = 'DIAMBIL' AND NEW.picked_up_at IS NULL THEN
        NEW.picked_up_at := pg_catalog.now();
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.validate_ticket_status_transition() IS 'Trigger BEFORE UPDATE: memvalidasi matriks 7-state, memblokir bypass approval pending, dan mengisi ready_at/picked_up_at';

CREATE OR REPLACE FUNCTION public.log_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_previous_status public.ticket_status;
    v_actor TEXT;
    v_note TEXT;
    v_default_note TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_previous_status := NULL;
    ELSIF TG_OP = 'UPDATE' AND (OLD.ticket_status IS DISTINCT FROM NEW.ticket_status) THEN
        v_previous_status := OLD.ticket_status;
    ELSE
        RETURN NEW;
    END IF;

    v_actor := COALESCE(
        NULLIF(pg_catalog.current_setting('app.status_log_actor', true), ''),
        COALESCE(NEW.mechanic_id::text, 'system')
    );

    v_default_note := CASE NEW.ticket_status
        WHEN 'ANTRE' THEN 'Tiket baru masuk antrean'
        WHEN 'DIKERJAKAN' THEN 'Pekerjaan dimulai'
        WHEN 'MENUNGGU_SPAREPART' THEN 'Menunggu sparepart tiba'
        WHEN 'MENUNGGU_APPROVAL_BIAYA' THEN 'Menunggu persetujuan biaya tambahan'
        WHEN 'SELESAI' THEN 'Pekerjaan selesai'
        WHEN 'DIAMBIL' THEN 'Motor diambil pelanggan'
        WHEN 'DIBATALKAN' THEN 'Tiket dibatalkan'
        ELSE 'Perubahan status'
    END;

    v_note := COALESCE(
        NULLIF(pg_catalog.current_setting('app.status_log_note', true), ''),
        v_default_note
    );

    INSERT INTO public.status_logs (
        service_ticket_id,
        previous_status,
        new_status,
        changed_by,
        changed_at_note,
        created_at
    ) VALUES (
        NEW.id,
        v_previous_status,
        NEW.ticket_status,
        v_actor,
        v_note,
        pg_catalog.now()
    );

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.log_status_change() IS 'Penulis tunggal audit log status_logs (AFTER INSERT OR UPDATE) membaca GUC lokal transaksi app.status_log_actor dan app.status_log_note';

CREATE OR REPLACE FUNCTION public.prevent_status_logs_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    RAISE EXCEPTION 'SERVISRODA_IMMUTABLE_AUDIT_LOG: Tabel status_logs bersifat append-only dan tidak dapat diubah atau dihapus'
        USING ERRCODE = '42501';
END;
$$;

COMMENT ON FUNCTION public.prevent_status_logs_mutation() IS 'Menolak UPDATE maupun DELETE pada tabel status_logs (strict append-only)';

CREATE OR REPLACE FUNCTION public.enforce_cost_approval_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'SERVISRODA_IMMUTABLE_APPROVAL: Baris cost_approvals tidak dapat dihapus'
            USING ERRCODE = '42501';
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.approval_status IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'SERVISRODA_IMMUTABLE_APPROVAL: Keputusan cost_approvals yang sudah final (%) tidak dapat diubah', OLD.approval_status
            USING ERRCODE = 'P0411';
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.enforce_cost_approval_immutability() IS 'Menolak DELETE selalu dan menolak UPDATE ketika approval_status sudah terminal (approved/rejected)';

CREATE OR REPLACE FUNCTION public.prevent_ticket_item_on_locked_ticket()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_status public.ticket_status;
BEGIN
    SELECT st.ticket_status
    INTO v_status
    FROM public.service_tickets st
    WHERE st.id = NEW.service_ticket_id;

    IF v_status IN ('SELESAI', 'DIAMBIL', 'DIBATALKAN') THEN
        RAISE EXCEPTION 'SERVISRODA_TICKET_LOCKED:%', v_status
            USING ERRCODE = 'P0413';
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.prevent_ticket_item_on_locked_ticket() IS 'Menolak penambahan ticket_items saat tiket sudah berstatus SELESAI, DIAMBIL, atau DIBATALKAN';

-- 7. Attach Triggers
CREATE TRIGGER trigger_workshops_updated_at
    BEFORE UPDATE ON public.workshops
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trigger_mechanics_updated_at
    BEFORE UPDATE ON public.mechanics
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trigger_service_tickets_updated_at
    BEFORE UPDATE ON public.service_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trigger_service_tickets_validate_status
    BEFORE UPDATE ON public.service_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_ticket_status_transition();

CREATE TRIGGER trigger_service_tickets_status_log
    AFTER INSERT OR UPDATE ON public.service_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.log_status_change();

CREATE TRIGGER trigger_status_logs_immutable
    BEFORE UPDATE OR DELETE ON public.status_logs
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_status_logs_mutation();

CREATE TRIGGER trigger_cost_approvals_immutable
    BEFORE UPDATE OR DELETE ON public.cost_approvals
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_cost_approval_immutability();

CREATE TRIGGER trigger_ticket_items_locked_guard
    BEFORE INSERT ON public.ticket_items
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_ticket_item_on_locked_ticket();

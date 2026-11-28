-- ============================================================================
-- SERVISRODA DATABASE SCHEMA V2.1 — Migration 0002:
-- Private Helper Functions, 2 ACID Cost Approval RPCs, Atomic Ticket RPCs,
-- Strict RLS (Zero anon grants), and Private Receive-Only Realtime Policies
-- ============================================================================

-- 1. Private Security-Definer Helpers (non-exposed schema)
CREATE OR REPLACE FUNCTION private.is_workshop_member(p_workshop_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.workshop_members wm
        WHERE wm.workshop_id = p_workshop_id
          AND wm.user_id = (select auth.uid())
    );
$$;

COMMENT ON FUNCTION private.is_workshop_member(UUID) IS 'Memeriksa apakah auth.uid() adalah anggota bengkel terkait tanpa mengekspos tabel workshop_members ke anon';

CREATE OR REPLACE FUNCTION private.ticket_token_exists(p_token TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.service_tickets st
        WHERE st.tracking_token = p_token
    );
$$;

COMMENT ON FUNCTION private.ticket_token_exists(TEXT) IS 'Memeriksa validitas tracking_token pelanggan (hanya mengembalikan BOOLEAN) untuk policy SELECT realtime.messages';

-- 2. ACID RPC #1: private.create_cost_approval_atomic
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
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_ticket public.service_tickets%ROWTYPE;
    v_workshop public.workshops%ROWTYPE;
    v_approval public.cost_approvals%ROWTYPE;
    v_updated_ticket public.service_tickets%ROWTYPE;
    v_clean_description TEXT;
    v_clean_actor TEXT;
BEGIN
    v_clean_description := pg_catalog.btrim(COALESCE(p_description, ''));
    IF pg_catalog.char_length(v_clean_description) < 3 THEN
        RAISE EXCEPTION 'SERVISRODA_VALIDATION_ERROR: Deskripsi biaya tambahan minimal 3 karakter'
            USING ERRCODE = 'P0400';
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'SERVISRODA_VALIDATION_ERROR: Nominal biaya tambahan harus lebih besar dari 0'
            USING ERRCODE = 'P0400';
    END IF;

    -- Lock ticket row first to serialize concurrent transitions and approval submissions
    SELECT st.*
    INTO v_ticket
    FROM public.service_tickets st
    WHERE st.id = p_ticket_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'SERVISRODA_NOT_FOUND'
            USING ERRCODE = 'P0404';
    END IF;

    IF v_ticket.workshop_id <> p_workshop_id THEN
        RAISE EXCEPTION 'SERVISRODA_FORBIDDEN'
            USING ERRCODE = 'P0403';
    END IF;

    IF v_ticket.ticket_status <> 'DIKERJAKAN' THEN
        RAISE EXCEPTION 'SERVISRODA_INVALID_STATUS_TRANSITION:%', v_ticket.ticket_status::text
            USING ERRCODE = 'P0409';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.cost_approvals ca
        WHERE ca.service_ticket_id = p_ticket_id
          AND ca.approval_status = 'pending'
    ) THEN
        RAISE EXCEPTION 'SERVISRODA_PENDING_APPROVAL_EXISTS'
            USING ERRCODE = 'P0410';
    END IF;

    SELECT w.*
    INTO v_workshop
    FROM public.workshops w
    WHERE w.id = v_ticket.workshop_id;

    INSERT INTO public.cost_approvals (
        service_ticket_id,
        additional_cost_amount,
        description,
        approval_status
    ) VALUES (
        p_ticket_id,
        p_amount,
        v_clean_description,
        'pending'
    )
    RETURNING * INTO v_approval;

    v_clean_actor := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_actor, '')), ''), 'system');

    PERFORM pg_catalog.set_config('app.status_log_actor', v_clean_actor, true);
    PERFORM pg_catalog.set_config(
        'app.status_log_note',
        'Mengajukan persetujuan biaya tambahan Rp' || pg_catalog.to_char(p_amount, 'FM999999999990') || ': ' || v_clean_description,
        true
    );

    UPDATE public.service_tickets st
    SET ticket_status = 'MENUNGGU_APPROVAL_BIAYA',
        additional_cost_amount = p_amount,
        additional_cost_description = v_clean_description
    WHERE st.id = p_ticket_id
    RETURNING * INTO v_updated_ticket;

    RETURN QUERY SELECT
        v_approval.id,
        v_approval.service_ticket_id,
        v_approval.additional_cost_amount,
        v_approval.description,
        v_approval.approval_status,
        v_approval.customer_decided_at,
        v_approval.created_at,
        v_updated_ticket.ticket_status,
        v_updated_ticket.workshop_id,
        v_updated_ticket.tracking_token,
        v_updated_ticket.customer_whatsapp,
        v_updated_ticket.ticket_code,
        v_updated_ticket.queue_date,
        v_updated_ticket.queue_number,
        v_updated_ticket.license_plate,
        v_workshop.name,
        v_workshop.address,
        v_updated_ticket.updated_at;
END;
$$;

COMMENT ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) IS 'ACID RPC pengajuan biaya tambahan (FOR UPDATE lock + insert cost_approvals + transisi MENUNGGU_APPROVAL_BIAYA)';

-- 3. ACID RPC #2: private.decide_cost_approval_atomic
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
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_approval public.cost_approvals%ROWTYPE;
    v_ticket public.service_tickets%ROWTYPE;
    v_updated_approval public.cost_approvals%ROWTYPE;
    v_updated_ticket public.service_tickets%ROWTYPE;
    v_note TEXT;
BEGIN
    IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'SERVISRODA_VALIDATION_ERROR: Keputusan harus approved atau rejected'
            USING ERRCODE = 'P0400';
    END IF;

    -- Lock joined approval + ticket row; mismatch yields 404 (anti-IDOR)
    SELECT ca.*
    INTO v_approval
    FROM public.cost_approvals ca
    INNER JOIN public.service_tickets st ON st.id = ca.service_ticket_id
    WHERE ca.id = p_approval_id
      AND st.tracking_token = p_tracking_token
    FOR UPDATE OF ca, st;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'SERVISRODA_NOT_FOUND'
            USING ERRCODE = 'P0404';
    END IF;

    IF v_approval.approval_status <> 'pending' THEN
        RAISE EXCEPTION 'SERVISRODA_APPROVAL_ALREADY_DECIDED:%', v_approval.approval_status::text
            USING ERRCODE = 'P0411';
    END IF;

    SELECT st.*
    INTO v_ticket
    FROM public.service_tickets st
    WHERE st.id = v_approval.service_ticket_id;

    UPDATE public.cost_approvals ca
    SET approval_status = p_decision,
        customer_decided_at = pg_catalog.now()
    WHERE ca.id = v_approval.id
    RETURNING * INTO v_updated_approval;

    IF p_decision = 'approved' THEN
        v_note := 'Pelanggan menyetujui biaya tambahan Rp' || pg_catalog.to_char(v_updated_approval.additional_cost_amount, 'FM999999999990');
    ELSE
        v_note := 'Pelanggan menolak biaya tambahan Rp' || pg_catalog.to_char(v_updated_approval.additional_cost_amount, 'FM999999999990') || ' — pekerjaan tambahan dihentikan';
    END IF;

    -- Set transaction-local GUCs so AFTER trigger log_status_change() is the SOLE writer
    PERFORM pg_catalog.set_config('app.status_log_actor', 'customer', true);
    PERFORM pg_catalog.set_config('app.status_log_note', v_note, true);

    UPDATE public.service_tickets st
    SET ticket_status = 'DIKERJAKAN'
    WHERE st.id = v_ticket.id
    RETURNING * INTO v_updated_ticket;

    RETURN QUERY SELECT
        v_updated_approval.id,
        v_updated_approval.approval_status,
        v_updated_approval.customer_decided_at,
        v_updated_ticket.ticket_status,
        v_updated_ticket.workshop_id,
        v_updated_ticket.id,
        v_updated_ticket.ticket_code,
        v_updated_ticket.queue_date,
        v_updated_ticket.queue_number,
        v_updated_ticket.tracking_token,
        v_updated_ticket.updated_at;
END;
$$;

COMMENT ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) IS 'ACID RPC keputusan biaya tambahan pelanggan (anti-IDOR 404, anti-double-click 409, single status_logs entry)';

-- 4. Atomic Ticket Intake & Status Update Helpers (hold advisory/row locks across full transaction)
CREATE OR REPLACE FUNCTION private.create_ticket_atomic(
    p_workshop_id UUID,
    p_mechanic_id UUID,
    p_license_plate TEXT,
    p_customer_whatsapp TEXT,
    p_customer_name_initial TEXT,
    p_complaint TEXT,
    p_idempotency_key TEXT,
    p_actor_name TEXT
) RETURNS TABLE (
    outcome TEXT,
    existing_license_plate TEXT,
    id UUID,
    workshop_id UUID,
    workshop_name TEXT,
    workshop_address TEXT,
    mechanic_id UUID,
    ticket_code TEXT,
    queue_date DATE,
    queue_number INTEGER,
    license_plate TEXT,
    customer_whatsapp TEXT,
    customer_name_initial TEXT,
    complaint TEXT,
    ticket_status public.ticket_status,
    tracking_token TEXT,
    ready_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_workshop public.workshops%ROWTYPE;
    v_ticket public.service_tickets%ROWTYPE;
    v_queue_number INTEGER;
    v_clean_key TEXT;
    v_clean_actor TEXT;
BEGIN
    SELECT w.*
    INTO v_workshop
    FROM public.workshops w
    WHERE w.id = p_workshop_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'SERVISRODA_NOT_FOUND'
            USING ERRCODE = 'P0404';
    END IF;

    v_clean_key := NULLIF(pg_catalog.btrim(COALESCE(p_idempotency_key, '')), '');

    IF v_clean_key IS NOT NULL THEN
        PERFORM pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtext('idemp:' || p_workshop_id::text || ':' || v_clean_key)
        );

        SELECT st.*
        INTO v_ticket
        FROM public.service_tickets st
        WHERE st.workshop_id = p_workshop_id
          AND st.idempotency_key = v_clean_key;

        IF FOUND THEN
            IF v_ticket.license_plate = p_license_plate THEN
                RETURN QUERY SELECT
                    'idempotency_hit'::TEXT,
                    NULL::TEXT,
                    v_ticket.id,
                    v_ticket.workshop_id,
                    v_workshop.name,
                    v_workshop.address,
                    v_ticket.mechanic_id,
                    v_ticket.ticket_code,
                    v_ticket.queue_date,
                    v_ticket.queue_number,
                    v_ticket.license_plate,
                    v_ticket.customer_whatsapp,
                    v_ticket.customer_name_initial,
                    v_ticket.complaint,
                    v_ticket.ticket_status,
                    v_ticket.tracking_token,
                    v_ticket.ready_at,
                    v_ticket.picked_up_at,
                    v_ticket.created_at,
                    v_ticket.updated_at;
                RETURN;
            ELSE
                RETURN QUERY SELECT
                    'idempotency_conflict'::TEXT,
                    v_ticket.license_plate,
                    NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
                    NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
                    NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
                    NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
                RETURN;
            END IF;
        END IF;
    END IF;

    v_queue_number := public.get_next_queue_number(p_workshop_id);
    v_clean_actor := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_actor_name, '')), ''), 'system');

    PERFORM pg_catalog.set_config('app.status_log_actor', v_clean_actor, true);
    PERFORM pg_catalog.set_config('app.status_log_note', 'Tiket baru masuk antrean', true);

    INSERT INTO public.service_tickets (
        workshop_id,
        mechanic_id,
        queue_number,
        idempotency_key,
        license_plate,
        customer_whatsapp,
        customer_name_initial,
        complaint,
        ticket_status
    ) VALUES (
        p_workshop_id,
        p_mechanic_id,
        v_queue_number,
        v_clean_key,
        p_license_plate,
        p_customer_whatsapp,
        p_customer_name_initial,
        p_complaint,
        'ANTRE'
    )
    RETURNING * INTO v_ticket;

    RETURN QUERY SELECT
        'created'::TEXT,
        NULL::TEXT,
        v_ticket.id,
        v_ticket.workshop_id,
        v_workshop.name,
        v_workshop.address,
        v_ticket.mechanic_id,
        v_ticket.ticket_code,
        v_ticket.queue_date,
        v_ticket.queue_number,
        v_ticket.license_plate,
        v_ticket.customer_whatsapp,
        v_ticket.customer_name_initial,
        v_ticket.complaint,
        v_ticket.ticket_status,
        v_ticket.tracking_token,
        v_ticket.ready_at,
        v_ticket.picked_up_at,
        v_ticket.created_at,
        v_ticket.updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_ticket_status_atomic(
    p_workshop_id UUID,
    p_ticket_id UUID,
    p_expected_current_status public.ticket_status,
    p_next_status public.ticket_status,
    p_note TEXT,
    p_actor_name TEXT
) RETURNS TABLE (
    outcome TEXT,
    current_status public.ticket_status,
    has_pending_approval BOOLEAN,
    id UUID,
    workshop_id UUID,
    workshop_name TEXT,
    workshop_address TEXT,
    mechanic_id UUID,
    ticket_code TEXT,
    queue_date DATE,
    queue_number INTEGER,
    license_plate TEXT,
    customer_whatsapp TEXT,
    customer_name_initial TEXT,
    complaint TEXT,
    ticket_status public.ticket_status,
    tracking_token TEXT,
    ready_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_ticket public.service_tickets%ROWTYPE;
    v_updated public.service_tickets%ROWTYPE;
    v_workshop public.workshops%ROWTYPE;
    v_has_pending BOOLEAN := false;
    v_clean_actor TEXT;
    v_clean_note TEXT;
BEGIN
    SELECT st.*
    INTO v_ticket
    FROM public.service_tickets st
    WHERE st.id = p_ticket_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT
            'not_found'::TEXT, NULL::public.ticket_status, false,
            NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
            NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
            NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
            NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    IF v_ticket.workshop_id <> p_workshop_id THEN
        RETURN QUERY SELECT
            'forbidden'::TEXT, NULL::public.ticket_status, false,
            NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
            NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
            NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
            NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    IF p_expected_current_status IS NOT NULL AND v_ticket.ticket_status <> p_expected_current_status THEN
        RETURN QUERY SELECT
            'stale_state'::TEXT, v_ticket.ticket_status, false,
            NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
            NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
            NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
            NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.cost_approvals ca
        WHERE ca.service_ticket_id = p_ticket_id
          AND ca.approval_status = 'pending'
    ) INTO v_has_pending;

    IF v_ticket.ticket_status = 'MENUNGGU_APPROVAL_BIAYA' AND v_has_pending THEN
        RETURN QUERY SELECT
            'pending_approval_unresolved'::TEXT, v_ticket.ticket_status, true,
            NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
            NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
            NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
            NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    v_clean_actor := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_actor_name, '')), ''), 'system');
    v_clean_note := NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '');

    PERFORM pg_catalog.set_config('app.status_log_actor', v_clean_actor, true);
    PERFORM pg_catalog.set_config('app.status_log_note', COALESCE(v_clean_note, ''), true);

    BEGIN
        UPDATE public.service_tickets st
        SET ticket_status = p_next_status
        WHERE st.id = p_ticket_id
        RETURNING * INTO v_updated;
    EXCEPTION
        WHEN SQLSTATE 'P0409' THEN
            RETURN QUERY SELECT
                'invalid_transition'::TEXT, v_ticket.ticket_status, v_has_pending,
                NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
                NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
                NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
                NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
            RETURN;
        WHEN SQLSTATE 'P0412' THEN
            RETURN QUERY SELECT
                'pending_approval_unresolved'::TEXT, v_ticket.ticket_status, true,
                NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
                NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
                NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
                NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
            RETURN;
    END;

    SELECT w.* INTO v_workshop FROM public.workshops w WHERE w.id = v_updated.workshop_id;

    SELECT EXISTS (
        SELECT 1
        FROM public.cost_approvals ca
        WHERE ca.service_ticket_id = p_ticket_id
          AND ca.approval_status = 'pending'
    ) INTO v_has_pending;

    RETURN QUERY SELECT
        'updated'::TEXT,
        v_updated.ticket_status,
        v_has_pending,
        v_updated.id,
        v_updated.workshop_id,
        v_workshop.name,
        v_workshop.address,
        v_updated.mechanic_id,
        v_updated.ticket_code,
        v_updated.queue_date,
        v_updated.queue_number,
        v_updated.license_plate,
        v_updated.customer_whatsapp,
        v_updated.customer_name_initial,
        v_updated.complaint,
        v_updated.ticket_status,
        v_updated.tracking_token,
        v_updated.ready_at,
        v_updated.picked_up_at,
        v_updated.created_at,
        v_updated.updated_at;
END;
$$;

-- 5. Service-Role-Only PostgREST Bridge Wrappers (keeps private schema unexposed from Data API)
CREATE OR REPLACE FUNCTION public.rpc_create_cost_approval_atomic(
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
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT * FROM private.create_cost_approval_atomic(p_ticket_id, p_workshop_id, p_amount, p_description, p_actor);
$$;

CREATE OR REPLACE FUNCTION public.rpc_decide_cost_approval_atomic(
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
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT * FROM private.decide_cost_approval_atomic(p_tracking_token, p_approval_id, p_decision);
$$;

CREATE OR REPLACE FUNCTION public.rpc_create_ticket_atomic(
    p_workshop_id UUID,
    p_mechanic_id UUID,
    p_license_plate TEXT,
    p_customer_whatsapp TEXT,
    p_customer_name_initial TEXT,
    p_complaint TEXT,
    p_idempotency_key TEXT,
    p_actor_name TEXT
) RETURNS TABLE (
    outcome TEXT,
    existing_license_plate TEXT,
    id UUID,
    workshop_id UUID,
    workshop_name TEXT,
    workshop_address TEXT,
    mechanic_id UUID,
    ticket_code TEXT,
    queue_date DATE,
    queue_number INTEGER,
    license_plate TEXT,
    customer_whatsapp TEXT,
    customer_name_initial TEXT,
    complaint TEXT,
    ticket_status public.ticket_status,
    tracking_token TEXT,
    ready_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT * FROM private.create_ticket_atomic(
        p_workshop_id,
        p_mechanic_id,
        p_license_plate,
        p_customer_whatsapp,
        p_customer_name_initial,
        p_complaint,
        p_idempotency_key,
        p_actor_name
    );
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_ticket_status_atomic(
    p_workshop_id UUID,
    p_ticket_id UUID,
    p_expected_current_status public.ticket_status,
    p_next_status public.ticket_status,
    p_note TEXT,
    p_actor_name TEXT
) RETURNS TABLE (
    outcome TEXT,
    current_status public.ticket_status,
    has_pending_approval BOOLEAN,
    id UUID,
    workshop_id UUID,
    workshop_name TEXT,
    workshop_address TEXT,
    mechanic_id UUID,
    ticket_code TEXT,
    queue_date DATE,
    queue_number INTEGER,
    license_plate TEXT,
    customer_whatsapp TEXT,
    customer_name_initial TEXT,
    complaint TEXT,
    ticket_status public.ticket_status,
    tracking_token TEXT,
    ready_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT * FROM private.update_ticket_status_atomic(
        p_workshop_id,
        p_ticket_id,
        p_expected_current_status,
        p_next_status,
        p_note,
        p_actor_name
    );
$$;

-- 6. Strict Privilege Control (Zero anon table grants, service_role-only RPCs)
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_workshop_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_workshop_member(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.ticket_token_exists(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.ticket_token_exists(TEXT) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.decide_cost_approval_atomic(TEXT, UUID, public.approval_status) TO service_role;

REVOKE ALL ON FUNCTION private.create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION private.update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_decide_cost_approval_atomic(TEXT, UUID, public.approval_status) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_decide_cost_approval_atomic(TEXT, UUID, public.approval_status) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.generate_ticket_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_ticket_code() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.generate_tracking_token() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_tracking_token() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_next_queue_number(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_next_queue_number(UUID) TO authenticated, service_role;

-- Table grants: zero anon grants, zero DELETE, zero UPDATE on status_logs/cost_approvals
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

GRANT SELECT ON public.workshops TO authenticated;
GRANT SELECT ON public.workshop_members TO authenticated;
GRANT SELECT ON public.mechanics TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.service_tickets TO authenticated;
GRANT SELECT, INSERT ON public.ticket_items TO authenticated;
GRANT SELECT, INSERT ON public.cost_approvals TO authenticated;
GRANT SELECT ON public.status_logs TO authenticated;
GRANT SELECT ON public.service_reminders TO authenticated;

-- 7. Enable RLS on all 8 public tables
ALTER TABLE public.workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mechanics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_reminders ENABLE ROW LEVEL SECURITY;

-- 8. Strict RLS Policies (scoped by workshop_id via private.is_workshop_member)
CREATE POLICY "authenticated_select_own_workshops"
    ON public.workshops
    FOR SELECT
    TO authenticated
    USING ((select private.is_workshop_member(id)));

CREATE POLICY "authenticated_select_own_workshop_memberships"
    ON public.workshop_members
    FOR SELECT
    TO authenticated
    USING (user_id = (select auth.uid()));

CREATE POLICY "authenticated_select_workshop_mechanics"
    ON public.mechanics
    FOR SELECT
    TO authenticated
    USING ((select private.is_workshop_member(workshop_id)));

CREATE POLICY "authenticated_select_workshop_tickets"
    ON public.service_tickets
    FOR SELECT
    TO authenticated
    USING ((select private.is_workshop_member(workshop_id)));

CREATE POLICY "authenticated_insert_workshop_tickets"
    ON public.service_tickets
    FOR INSERT
    TO authenticated
    WITH CHECK ((select private.is_workshop_member(workshop_id)));

CREATE POLICY "authenticated_update_workshop_tickets"
    ON public.service_tickets
    FOR UPDATE
    TO authenticated
    USING ((select private.is_workshop_member(workshop_id)))
    WITH CHECK ((select private.is_workshop_member(workshop_id)));

CREATE POLICY "authenticated_select_workshop_ticket_items"
    ON public.ticket_items
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.service_tickets st
            WHERE st.id = ticket_items.service_ticket_id
              AND (select private.is_workshop_member(st.workshop_id))
        )
    );

CREATE POLICY "authenticated_insert_workshop_ticket_items"
    ON public.ticket_items
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.service_tickets st
            WHERE st.id = ticket_items.service_ticket_id
              AND (select private.is_workshop_member(st.workshop_id))
        )
    );

CREATE POLICY "authenticated_select_workshop_cost_approvals"
    ON public.cost_approvals
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.service_tickets st
            WHERE st.id = cost_approvals.service_ticket_id
              AND (select private.is_workshop_member(st.workshop_id))
        )
    );

CREATE POLICY "authenticated_insert_workshop_cost_approvals"
    ON public.cost_approvals
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.service_tickets st
            WHERE st.id = cost_approvals.service_ticket_id
              AND (select private.is_workshop_member(st.workshop_id))
        )
    );

CREATE POLICY "authenticated_select_workshop_status_logs"
    ON public.status_logs
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.service_tickets st
            WHERE st.id = status_logs.service_ticket_id
              AND (select private.is_workshop_member(st.workshop_id))
        )
    );

CREATE POLICY "authenticated_select_workshop_service_reminders"
    ON public.service_reminders
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.service_tickets st
            WHERE st.id = service_reminders.service_ticket_id
              AND (select private.is_workshop_member(st.workshop_id))
        )
    );

-- 9. Private Receive-Only Realtime Policies (SELECT-only on realtime.messages)
-- IMPORTANT: NEVER run ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY (triggers 42501)
CREATE POLICY "realtime_select_ticket_broadcast_by_token"
    ON realtime.messages
    FOR SELECT
    TO anon, authenticated
    USING (
        realtime.messages.extension = 'broadcast'
        AND realtime.topic() LIKE 'ticket:%'
        AND (select private.ticket_token_exists(pg_catalog.split_part(realtime.topic(), ':', 2)))
    );

CREATE POLICY "realtime_select_workshop_broadcast_by_member"
    ON realtime.messages
    FOR SELECT
    TO authenticated
    USING (
        realtime.messages.extension = 'broadcast'
        AND realtime.topic() LIKE 'workshop:%'
        AND pg_catalog.split_part(realtime.topic(), ':', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND (select private.is_workshop_member(pg_catalog.split_part(realtime.topic(), ':', 2)::uuid))
    );

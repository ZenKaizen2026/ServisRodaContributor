-- ============================================================================
-- SERVISRODA V2.1 — Migration 0004:
-- 1. Reject self-transitions (S -> S) cleanly in private.update_ticket_status_atomic
--    with outcome 'invalid_transition' (matching assertManualTransition 1:1),
--    preventing spurious updated_at bumps on terminal/active states.
-- 2. Evaluate MENUNGGU_APPROVAL_BIAYA pending-approval guard (P0412) BEFORE
--    the CASE transition matrix in public.validate_ticket_status_transition()
--    when OLD.ticket_status IS DISTINCT FROM NEW.ticket_status, while preserving
--    OLD.ticket_status IS NOT DISTINCT FROM NEW.ticket_status -> RETURN NEW
--    for non-status column updates.
-- ============================================================================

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

    -- Anti-bypass guard: cannot leave MENUNGGU_APPROVAL_BIAYA while pending approval exists
    IF OLD.ticket_status = 'MENUNGGU_APPROVAL_BIAYA' THEN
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

COMMENT ON FUNCTION public.validate_ticket_status_transition() IS 'Trigger BEFORE UPDATE: memvalidasi anti-bypass approval pending (P0412) sebelum matriks 7-state (P0409) dan mengisi ready_at/picked_up_at';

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

    -- Self-transitions (S -> S) are always invalid transitions (matches assertManualTransition 1:1)
    IF v_ticket.ticket_status = p_next_status THEN
        RETURN QUERY SELECT
            'invalid_transition'::TEXT, v_ticket.ticket_status, v_has_pending,
            NULL::UUID, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID,
            NULL::TEXT, NULL::DATE, NULL::INTEGER, NULL::TEXT, NULL::TEXT,
            NULL::TEXT, NULL::TEXT, NULL::public.ticket_status, NULL::TEXT,
            NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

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

REVOKE ALL ON FUNCTION private.update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_ticket_status_atomic(UUID, UUID, public.ticket_status, public.ticket_status, TEXT, TEXT) TO service_role;

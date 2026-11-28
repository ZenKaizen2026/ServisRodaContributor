-- ============================================================================
-- SERVISRODA V2.1 — Migration 0003:
-- Ensure PENDING_APPROVAL_EXISTS (P0410) is checked before
-- INVALID_STATUS_TRANSITION (P0409) in private.create_cost_approval_atomic
-- so duplicate submission on MENUNGGU_APPROVAL_BIAYA returns 409 PENDING_APPROVAL_EXISTS.
-- ============================================================================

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

    IF EXISTS (
        SELECT 1
        FROM public.cost_approvals ca
        WHERE ca.service_ticket_id = p_ticket_id
          AND ca.approval_status = 'pending'
    ) THEN
        RAISE EXCEPTION 'SERVISRODA_PENDING_APPROVAL_EXISTS'
            USING ERRCODE = 'P0410';
    END IF;

    IF v_ticket.ticket_status <> 'DIKERJAKAN' THEN
        RAISE EXCEPTION 'SERVISRODA_INVALID_STATUS_TRANSITION:%', v_ticket.ticket_status::text
            USING ERRCODE = 'P0409';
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

REVOKE ALL ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.create_cost_approval_atomic(UUID, UUID, NUMERIC, TEXT, TEXT) TO service_role;

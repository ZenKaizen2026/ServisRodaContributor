-- ============================================================================
-- SERVISRODA V2.1 — Migration 0005 (QA-002 Remediation):
-- Validate mechanic_id existence (P0404 SERVISRODA_MECHANIC_NOT_FOUND) and
-- workshop ownership (P0403 SERVISRODA_MECHANIC_FORBIDDEN) inside
-- private.create_ticket_atomic when p_mechanic_id IS NOT NULL.
-- ============================================================================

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
    v_mechanic_workshop_id UUID;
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

    IF p_mechanic_id IS NOT NULL THEN
        SELECT m.workshop_id
        INTO v_mechanic_workshop_id
        FROM public.mechanics m
        WHERE m.id = p_mechanic_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'SERVISRODA_MECHANIC_NOT_FOUND'
                USING ERRCODE = 'P0404';
        END IF;

        IF v_mechanic_workshop_id <> p_workshop_id THEN
            RAISE EXCEPTION 'SERVISRODA_MECHANIC_FORBIDDEN'
                USING ERRCODE = 'P0403';
        END IF;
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

REVOKE ALL ON FUNCTION private.create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_create_ticket_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

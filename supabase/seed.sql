-- ============================================================================
-- SERVISRODA SYNTHETIC DEMO SEED (Zero Real PII)
-- 1 Workshop, 2 Mechanics, 1 Synthetic Auth Staff Account + workshop_members,
-- and 6 Tickets across all 6 active lifecycle statuses with items & approvals.
-- ============================================================================

DO $$
DECLARE
    v_workshop_id UUID := '11111111-1111-4111-8111-111111111101';
    v_user_id     UUID := '22222222-2222-4222-8222-222222222201';
    v_mech_1      UUID := '33333333-3333-4333-8333-333333333301';
    v_mech_2      UUID := '33333333-3333-4333-8333-333333333302';

    v_t1 UUID := '44444444-4444-4444-8444-444444444401'; -- ANTRE
    v_t2 UUID := '44444444-4444-4444-8444-444444444402'; -- DIKERJAKAN
    v_t3 UUID := '44444444-4444-4444-8444-444444444403'; -- MENUNGGU_SPAREPART
    v_t4 UUID := '44444444-4444-4444-8444-444444444404'; -- MENUNGGU_APPROVAL_BIAYA
    v_t5 UUID := '44444444-4444-4444-8444-444444444405'; -- SELESAI
    v_t6 UUID := '44444444-4444-4444-8444-444444444406'; -- DIAMBIL

    v_today_wib DATE := (now() AT TIME ZONE 'Asia/Jakarta')::date;
    v_wib_tag   TEXT := to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD');
BEGIN
    -- 1. Synthetic Workshop
    INSERT INTO public.workshops (id, name, phone, address, whatsapp_number, is_active)
    VALUES (
        v_workshop_id,
        'Bengkel ServisRoda Demo',
        '022-0001000',
        'Jl. Contoh Inovasi No. 10, Bandung',
        '6281100000001',
        true
    )
    ON CONFLICT (id) DO NOTHING;

    -- 2. Synthetic Auth User for Workshop Staff (email: staff@servisroda.local / pass: ServisRodaDemo123!)
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_user_id) THEN
        INSERT INTO auth.users (
            id,
            instance_id,
            aud,
            role,
            email,
            encrypted_password,
            email_confirmed_at,
            raw_app_meta_data,
            raw_user_meta_data,
            created_at,
            updated_at,
            confirmation_token,
            recovery_token,
            email_change_token_new,
            email_change
        ) VALUES (
            v_user_id,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            'staff@servisroda.local',
            extensions.crypt('ServisRodaDemo123!', extensions.gen_salt('bf')),
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"name":"Staf Demo ServisRoda"}'::jsonb,
            now(),
            now(),
            '',
            '',
            '',
            ''
        );

        INSERT INTO auth.identities (
            id,
            user_id,
            identity_data,
            provider,
            provider_id,
            last_sign_in_at,
            created_at,
            updated_at
        ) VALUES (
            v_user_id,
            v_user_id,
            jsonb_build_object('sub', v_user_id::text, 'email', 'staff@servisroda.local'),
            'email',
            v_user_id::text,
            now(),
            now(),
            now()
        );
    END IF;

    -- 3. Workshop Membership
    INSERT INTO public.workshop_members (workshop_id, user_id, role)
    VALUES (v_workshop_id, v_user_id, 'owner')
    ON CONFLICT (workshop_id, user_id) DO NOTHING;

    -- 4. Two Synthetic Mechanics
    INSERT INTO public.mechanics (id, workshop_id, name, phone, whatsapp_number, is_active)
    VALUES
        (v_mech_1, v_workshop_id, 'Mekanik Demo A', '081100000011', '6281100000011', true),
        (v_mech_2, v_workshop_id, 'Mekanik Demo B', '081100000012', '6281100000012', true)
    ON CONFLICT (id) DO NOTHING;

    -- 5. Six Synthetic Service Tickets Across 6 Active Lifecycle Statuses
    -- Ticket 1: ANTRE
    IF NOT EXISTS (SELECT 1 FROM public.service_tickets WHERE id = v_t1) THEN
        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Tiket baru masuk antrean', true);
        INSERT INTO public.service_tickets (
            id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number,
            license_plate, customer_whatsapp, customer_name_initial, complaint,
            ticket_status, tracking_token
        ) VALUES (
            v_t1, v_workshop_id, v_mech_1, 'SR-' || v_wib_tag || '-9001', v_today_wib, 1,
            'D 9001 SRD', '6281100000101', 'Pelanggan A.', 'Servis ringan berkala dan cek rem depan',
            'ANTRE', 'demo0001000000000000000000000001'
        );
    END IF;

    -- Ticket 2: DIKERJAKAN
    IF NOT EXISTS (SELECT 1 FROM public.service_tickets WHERE id = v_t2) THEN
        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Tiket baru masuk antrean', true);
        INSERT INTO public.service_tickets (
            id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number,
            license_plate, customer_whatsapp, customer_name_initial, complaint,
            ticket_status, tracking_token
        ) VALUES (
            v_t2, v_workshop_id, v_mech_1, 'SR-' || v_wib_tag || '-9002', v_today_wib, 2,
            'D 9002 SRD', '6281100000102', 'Pelanggan B.', 'Tarikan gas berat dan oli mesin rembes',
            'ANTRE', 'demo0002000000000000000000000002'
        );

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Mulai pembongkaran CVT dan cek oli', true);
        UPDATE public.service_tickets SET ticket_status = 'DIKERJAKAN' WHERE id = v_t2;

        INSERT INTO public.ticket_items (service_ticket_id, item_name, quantity, price)
        VALUES
            (v_t2, 'Jasa Servis CVT', 1, 45000),
            (v_t2, 'Oli Mesin Sintetik 0.8L', 1, 65000);
    END IF;

    -- Ticket 3: MENUNGGU_SPAREPART
    IF NOT EXISTS (SELECT 1 FROM public.service_tickets WHERE id = v_t3) THEN
        PERFORM set_config('app.status_log_actor', 'Mekanik Demo B', true);
        PERFORM set_config('app.status_log_note', 'Tiket baru masuk antrean', true);
        INSERT INTO public.service_tickets (
            id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number,
            license_plate, customer_whatsapp, customer_name_initial, complaint,
            ticket_status, tracking_token
        ) VALUES (
            v_t3, v_workshop_id, v_mech_2, 'SR-' || v_wib_tag || '-9003', v_today_wib, 3,
            'D 9003 SRD', '6281100000103', 'Pelanggan C.', 'Rantai berisik dan gear belakang aus',
            'ANTRE', 'demo0003000000000000000000000003'
        );

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo B', true);
        PERFORM set_config('app.status_log_note', 'Pengecekan set rantai dan gear', true);
        UPDATE public.service_tickets SET ticket_status = 'DIKERJAKAN' WHERE id = v_t3;

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo B', true);
        PERFORM set_config('app.status_log_note', 'Menunggu pengiriman gear set ukuran 428', true);
        UPDATE public.service_tickets SET ticket_status = 'MENUNGGU_SPAREPART' WHERE id = v_t3;
    END IF;

    -- Ticket 4: MENUNGGU_APPROVAL_BIAYA (with pending cost_approval via ACID RPC!)
    IF NOT EXISTS (SELECT 1 FROM public.service_tickets WHERE id = v_t4) THEN
        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Tiket baru masuk antrean', true);
        INSERT INTO public.service_tickets (
            id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number,
            license_plate, customer_whatsapp, customer_name_initial, complaint,
            ticket_status, tracking_token
        ) VALUES (
            v_t4, v_workshop_id, v_mech_1, 'SR-' || v_wib_tag || '-9004', v_today_wib, 4,
            'D 9004 SRD', '6281100000104', 'Pelanggan D.', 'Bunyi kasar dari area roda depan saat mengerem',
            'ANTRE', 'demo0004000000000000000000000004'
        );

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Pengerjaan dimulai', true);
        UPDATE public.service_tickets SET ticket_status = 'DIKERJAKAN' WHERE id = v_t4;

        INSERT INTO public.ticket_items (service_ticket_id, item_name, quantity, price)
        VALUES (v_t4, 'Jasa Pengecekan Rem Depan', 1, 25000);

        PERFORM private.create_cost_approval_atomic(
            v_t4,
            v_workshop_id,
            135000,
            'Kampas rem cakram habis dan piringan bergelombang perlu ganti set',
            'Mekanik Demo A'
        );
    END IF;

    -- Ticket 5: SELESAI (after an approved cost_approval)
    IF NOT EXISTS (SELECT 1 FROM public.service_tickets WHERE id = v_t5) THEN
        PERFORM set_config('app.status_log_actor', 'Mekanik Demo B', true);
        PERFORM set_config('app.status_log_note', 'Tiket baru masuk antrean', true);
        INSERT INTO public.service_tickets (
            id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number,
            license_plate, customer_whatsapp, customer_name_initial, complaint,
            ticket_status, tracking_token
        ) VALUES (
            v_t5, v_workshop_id, v_mech_2, 'SR-' || v_wib_tag || '-9005', v_today_wib, 5,
            'D 9005 SRD', '6281100000105', 'Pelanggan E.', 'Starter elektrik tidak berfungsi',
            'ANTRE', 'demo0005000000000000000000000005'
        );

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo B', true);
        PERFORM set_config('app.status_log_note', 'Cek kelistrikan dan aki', true);
        UPDATE public.service_tickets SET ticket_status = 'DIKERJAKAN' WHERE id = v_t5;

        INSERT INTO public.ticket_items (service_ticket_id, item_name, quantity, price)
        VALUES
            (v_t5, 'Jasa Cek Kelistrikan', 1, 35000),
            (v_t5, 'Aki Kering 12V 5Ah', 1, 220000);

        PERFORM private.create_cost_approval_atomic(
            v_t5,
            v_workshop_id,
            220000,
            'Aki soak dan perlu penggantian aki kering baru',
            'Mekanik Demo B'
        );

        PERFORM private.decide_cost_approval_atomic(
            'demo0005000000000000000000000005',
            (SELECT ca.id FROM public.cost_approvals ca WHERE ca.service_ticket_id = v_t5 LIMIT 1),
            'approved'
        );

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo B', true);
        PERFORM set_config('app.status_log_note', 'Penggantian aki selesai, starter normal', true);
        UPDATE public.service_tickets SET ticket_status = 'SELESAI' WHERE id = v_t5;
    END IF;

    -- Ticket 6: DIAMBIL
    IF NOT EXISTS (SELECT 1 FROM public.service_tickets WHERE id = v_t6) THEN
        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Tiket baru masuk antrean', true);
        INSERT INTO public.service_tickets (
            id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number,
            license_plate, customer_whatsapp, customer_name_initial, complaint,
            ticket_status, tracking_token
        ) VALUES (
            v_t6, v_workshop_id, v_mech_1, 'SR-' || v_wib_tag || '-9006', v_today_wib, 6,
            'D 9006 SRD', '6281100000106', 'Pelanggan F.', 'Ganti busi dan bersihkan filter udara',
            'ANTRE', 'demo0006000000000000000000000006'
        );

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Pengerjaan dimulai', true);
        UPDATE public.service_tickets SET ticket_status = 'DIKERJAKAN' WHERE id = v_t6;

        INSERT INTO public.ticket_items (service_ticket_id, item_name, quantity, price)
        VALUES
            (v_t6, 'Busi Standar', 1, 25000),
            (v_t6, 'Filter Udara', 1, 45000);

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Servis selesai dan siap diambil', true);
        UPDATE public.service_tickets SET ticket_status = 'SELESAI' WHERE id = v_t6;

        PERFORM set_config('app.status_log_actor', 'Mekanik Demo A', true);
        PERFORM set_config('app.status_log_note', 'Motor sudah diambil pelanggan', true);
        UPDATE public.service_tickets SET ticket_status = 'DIAMBIL' WHERE id = v_t6;
    END IF;
END $$;

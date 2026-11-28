import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PublicTicketDtoSchema,
  type CreateTicketResponseDto,
  type HealthCheckDto,
} from '@/contracts';
import {
  ApiClientError,
  createServisRodaApiClient,
  getHealth,
  resetMockApiStore,
} from '@/shared/api-client';

describe('shared/api-client', () => {
  beforeEach(() => {
    resetMockApiStore();
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_API_MODE;
  });

  describe('mock mode (NEXT_PUBLIC_API_MODE=mock)', () => {
    it('supports full MVP v1 workflow in mock mode with zero-PII public tracker', async () => {
      const client = createServisRodaApiClient({ mode: 'mock' });

      const health = await client.getHealth();
      expect(health.status).toBe('ok');
      expect(health.database).toBe('connected');

      const session = await client.loginStaff({
        email: 'mekanik@bengkelmitra.local',
        password: 'password123',
      });
      expect(session.workshop_name).toBe('Bengkel Motor Mandiri');

      const created = await client.createTicket({
        license_plate: 'be 7777 zz',
        customer_whatsapp: '081234567890',
        customer_name_initial: 'B.S.',
        complaint: 'Servis rutin dan cek rantai',
      });
      expect(created.license_plate).toBe('BE 7777 ZZ');
      expect(created.ticket_status).toBe('ANTRE');
      expect(created.wa_link).toContain('https://wa.me/6281234567890');

      const board = await client.listTickets();
      expect(board.tickets.some((t) => t.id === created.id)).toBe(true);

      const started = await client.updateTicketStatus(created.id, {
        expected_current_status: 'ANTRE',
        next_status: 'DIKERJAKAN',
      });
      expect(started.ticket_status).toBe('DIKERJAKAN');

      const item = await client.addTicketItem(created.id, {
        item_name: 'Oli Mesin MPX2',
        quantity: 1,
        price: 55000,
      });
      expect(item.item_name).toBe('Oli Mesin MPX2');

      const approvalRes = await client.createApproval(created.id, {
        additional_cost_amount: 95000,
        description: 'Rantai keteng aus, perlu ganti',
      });
      expect(approvalRes.ticket_status).toBe('MENUNGGU_APPROVAL_BIAYA');

      // Manual bypass must fail with 409 PENDING_APPROVAL_UNRESOLVED
      await expect(
        client.updateTicketStatus(created.id, {
          expected_current_status: 'MENUNGGU_APPROVAL_BIAYA',
          next_status: 'DIKERJAKAN',
        })
      ).rejects.toMatchObject({
        code: 'PENDING_APPROVAL_UNRESOLVED',
        httpStatus: 409,
      });

      const publicTrack = await client.getPublicTrack(created.tracking_token);
      PublicTicketDtoSchema.parse(publicTrack);
      expect(publicTrack.license_plate_masked).toBe('BE **** ZZ');
      expect(JSON.stringify(publicTrack)).not.toContain('6281234567890');
      expect(JSON.stringify(publicTrack)).not.toContain('customer_whatsapp');

      const decided = await client.decideApproval(
        created.tracking_token,
        approvalRes.approval.id,
        { decision: 'approved' }
      );
      expect(decided.approval_status).toBe('approved');
      expect(decided.ticket_status).toBe('DIKERJAKAN');

      // Double-click decision must fail with 409 APPROVAL_ALREADY_DECIDED
      await expect(
        client.decideApproval(created.tracking_token, approvalRes.approval.id, {
          decision: 'rejected',
        })
      ).rejects.toMatchObject({
        code: 'APPROVAL_ALREADY_DECIDED',
        httpStatus: 409,
      });

      const done = await client.updateTicketStatus(created.id, {
        expected_current_status: 'DIKERJAKAN',
        next_status: 'SELESAI',
      });
      expect(done.ready_at).not.toBeNull();

      // Adding item after SELESAI must fail with 409 TICKET_LOCKED
      await expect(
        client.addTicketItem(created.id, {
          item_name: 'Busi',
          quantity: 1,
          price: 25000,
        })
      ).rejects.toMatchObject({
        code: 'TICKET_LOCKED',
        httpStatus: 409,
      });

      const logout = await client.logoutStaff();
      expect(logout.logged_out).toBe(true);
    });

    it('enforces idempotency hit and 409 IDEMPOTENCY_KEY_REUSED in mock mode', async () => {
      const client = createServisRodaApiClient({ mode: 'mock' });
      const key = '12345678-1234-4123-8123-123456789012';

      const first = await client.createTicket(
        {
          license_plate: 'BE 5555 CD',
          customer_whatsapp: '081234567890',
          complaint: 'Ganti kampas rem',
        },
        { idempotencyKey: key }
      );

      const replay = await client.createTicket(
        {
          license_plate: 'be  5555 cd',
          customer_whatsapp: '081234567890',
          complaint: 'Ganti kampas rem',
        },
        { idempotencyKey: key }
      );
      expect(replay.id).toBe(first.id);

      await expect(
        client.createTicket(
          {
            license_plate: 'B 8888 EF',
            customer_whatsapp: '081234567890',
            complaint: 'Ganti oli',
          },
          { idempotencyKey: key }
        )
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED',
        httpStatus: 409,
      });
    });

    it('defaults listTickets to today WIB date when date query is omitted', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date('2026-11-27T05:00:00.000Z')); // 12:00 WIB on 2026-11-27
        resetMockApiStore();
        const client = createServisRodaApiClient({ mode: 'mock' });

        const yesterdayTicket = await client.createTicket({
          license_plate: 'D 1111 OLD',
          customer_whatsapp: '081234567899',
          complaint: 'Tiket kemarin di mock store',
        });
        expect(yesterdayTicket.queue_date).toBe('2026-11-27');

        vi.setSystemTime(new Date('2026-11-28T05:00:00.000Z')); // 12:00 WIB on 2026-11-28
        const defaultBoard = await client.listTickets();
        expect(defaultBoard.tickets.some((t) => t.id === yesterdayTicket.id)).toBe(
          false
        );

        const explicitBoard = await client.listTickets({ date: '2026-11-27' });
        expect(explicitBoard.tickets.some((t) => t.id === yesterdayTicket.id)).toBe(
          true
        );
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('live mode', () => {
    it('auto-generates X-Idempotency-Key on createTicket and unwraps { data }', async () => {
      const mockTicket: CreateTicketResponseDto = {
        id: '33333333-3333-4333-8333-333333333333',
        ticket_code: 'SR-20261127-0001',
        queue_date: '2026-11-27',
        queue_number: 1,
        ticket_status: 'ANTRE',
        license_plate: 'BE 1234 AB',
        customer_name_initial: 'S.R.',
        complaint: 'Ganti oli',
        tracking_token: '9f84a2c0e71b4d1289ab0123cd45ef67',
        tracking_url: 'https://servisroda.vercel.app/track/9f84a2c0e71b4d1289ab0123cd45ef67',
        wa_link: 'https://wa.me/6281234567890?text=Halo',
        created_at: '2026-11-27T10:15:00.000Z',
      };

      const fetchImpl = vi.fn<typeof fetch>(async () => {
        return new Response(JSON.stringify({ data: mockTicket }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        });
      });

      const client = createServisRodaApiClient({
        mode: 'live',
        baseUrl: 'https://servisroda.vercel.app',
        fetchImpl,
      });

      const res = await client.createTicket({
        license_plate: 'BE 1234 AB',
        customer_whatsapp: '081234567890',
        complaint: 'Ganti oli',
      });

      expect(res.ticket_code).toBe('SR-20261127-0001');
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      const [url, init] = fetchImpl.mock.calls[0]!;
      expect(url).toBe('https://servisroda.vercel.app/api/tickets');
      const headers = new Headers(init?.headers);
      expect(headers.get('x-idempotency-key')).toMatch(/^[0-9a-f-]{36}$/i);
    });

    it('throws typed ApiClientError when server returns standard { error } envelope', async () => {
      const fetchImpl = vi.fn<typeof fetch>(async () => {
        return new Response(
          JSON.stringify({
            error: {
              code: 'STALE_TICKET_STATE',
              message: 'Tiket sudah berubah.',
              requestId: 'req-123',
            },
          }),
          {
            status: 409,
            headers: { 'content-type': 'application/json' },
          }
        );
      });

      const client = createServisRodaApiClient({
        mode: 'live',
        fetchImpl,
      });

      await expect(
        client.updateTicketStatus('33333333-3333-4333-8333-333333333333', {
          expected_current_status: 'DIKERJAKAN',
          next_status: 'SELESAI',
        })
      ).rejects.toBeInstanceOf(ApiClientError);

      try {
        await client.updateTicketStatus('33333333-3333-4333-8333-333333333333', {
          expected_current_status: 'DIKERJAKAN',
          next_status: 'SELESAI',
        });
      } catch (err) {
        const apiErr = err as ApiClientError;
        expect(apiErr.code).toBe('STALE_TICKET_STATE');
        expect(apiErr.httpStatus).toBe(409);
        expect(apiErr.requestId).toBe('req-123');
      }
    });

    it('calls /api/health cleanly in live mode', async () => {
      const payload: HealthCheckDto = {
        status: 'ok',
        database: 'connected',
        timestamp: '2026-11-27T10:15:00.000Z',
      };
      const fetchImpl = vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ data: payload }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
      );

      const client = createServisRodaApiClient({ mode: 'live', fetchImpl });
      const res = await client.getHealth();
      expect(res).toEqual(payload);
    });

    it('switches default top-level functions to mock mode when NEXT_PUBLIC_API_MODE=mock', async () => {
      process.env.NEXT_PUBLIC_API_MODE = 'mock';
      const health = await getHealth();
      expect(health.status).toBe('ok');
      expect(health.database).toBe('connected');
    });
  });
});

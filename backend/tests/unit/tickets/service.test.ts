import { describe, expect, it, vi } from 'vitest';
import {
  type BroadcastEvent,
  type RateLimiterPort,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type StaffSessionDto,
  type TicketDetailRecord,
  type TicketRecord,
  type TicketRepoPort,
  type WaLinkBuilderPort,
} from '@/contracts';
import {
  addTicketItem,
  createTicket,
  getHealthStatus,
  getPublicTrack,
  getTicketDetail,
  listTickets,
  updateTicketStatus,
  type TicketsServiceDeps,
} from '@/server/modules/tickets/service';

const STAFF_SESSION: StaffSessionDto = {
  user_id: '11111111-1111-4111-8111-111111111111',
  workshop_id: '22222222-2222-4222-8222-222222222222',
  workshop_name: 'Bengkel Motor Mandiri',
  role: 'mechanic',
};

function makeTicketRecord(overrides: Partial<TicketRecord> = {}): TicketRecord {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    workshop_id: STAFF_SESSION.workshop_id,
    workshop_name: 'Bengkel Motor Mandiri',
    workshop_address: 'Jl. Contoh No. 12, Bandar Lampung',
    mechanic_id: null,
    ticket_code: 'SR-20261127-0001',
    queue_date: '2026-11-27',
    queue_number: 1,
    license_plate: 'BE 1234 AB',
    customer_whatsapp: '6281234567890',
    customer_name_initial: 'S.R.',
    complaint: 'Ganti oli dan cek rem depan',
    ticket_status: 'ANTRE',
    tracking_token: '9f84a2c0e71b4d1289ab0123cd45ef67',
    has_pending_approval: false,
    ready_at: null,
    picked_up_at: null,
    created_at: '2026-11-27T10:15:00.000Z',
    updated_at: '2026-11-27T10:15:00.000Z',
    ...overrides,
  };
}

function createTestDeps(overrides: Partial<TicketsServiceDeps> = {}): {
  deps: TicketsServiceDeps;
  publishedEvents: BroadcastEvent[];
} {
  const publishedEvents: BroadcastEvent[] = [];

  const staffAuth: StaffAuthPort = {
    getAuthenticatedStaff: vi.fn(async () => STAFF_SESSION),
    requireAuthenticatedStaff: vi.fn(async () => STAFF_SESSION),
    loginStaff: vi.fn(),
    logoutStaff: vi.fn(),
  };

  const ticketRepo: TicketRepoPort = {
    checkHealth: vi.fn(async () => ({ database: 'connected' as const })),
    findTicketByIdempotencyKey: vi.fn(async () => null),
    createTicket: vi.fn(async (input) => ({
      kind: 'created' as const,
      ticket: makeTicketRecord({
        license_plate: input.license_plate,
        customer_whatsapp: input.customer_whatsapp,
        customer_name_initial: input.customer_name_initial,
        complaint: input.complaint,
        mechanic_id: input.mechanic_id,
      }),
    })),
    listTickets: vi.fn(async () => []),
    getTicketDetailById: vi.fn(async () => ({ kind: 'not_found' as const })),
    updateTicketStatus: vi.fn(async () => ({ kind: 'not_found' as const })),
    addTicketItem: vi.fn(async () => ({ kind: 'not_found' as const })),
    getPublicTicketByToken: vi.fn(async () => null),
  };

  const waLinkBuilder: WaLinkBuilderPort = {
    normalizePhoneE164: (raw) => {
      const digits = raw.replace(/\D/g, '');
      if (digits.startsWith('0')) {
        return `62${digits.slice(1)}`;
      }
      return digits;
    },
    buildWaLink: (input) =>
      `https://wa.me/${input.customer_whatsapp}?text=${encodeURIComponent(
        `${input.ticket_code} ${input.tracking_url}`
      )}`,
  };

  const realtimePublisher: RealtimePublisherPort = {
    publish: vi.fn(async (event) => {
      publishedEvents.push(event);
      return { ok: true as const };
    }),
  };

  const rateLimiter: RateLimiterPort = {
    check: vi.fn(async () => ({
      allowed: true,
      remaining: 59,
      reset_at_epoch_ms: Date.now() + 60_000,
    })),
  };

  return {
    deps: {
      staffAuth,
      ticketRepo,
      waLinkBuilder,
      realtimePublisher,
      rateLimiter,
      appBaseUrl: 'https://servisroda.vercel.app',
      ...overrides,
    },
    publishedEvents,
  };
}

describe('tickets/service', () => {
  describe('getHealthStatus', () => {
    it('returns ok + connected when repo checkHealth reports connected', async () => {
      const { deps } = createTestDeps();
      const health = await getHealthStatus(deps);
      expect(health.status).toBe('ok');
      expect(health.database).toBe('connected');
      expect(health.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('returns degraded + disconnected when repo checkHealth throws', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.ticketRepo.checkHealth).mockRejectedValueOnce(new Error('conn refused'));
      const health = await getHealthStatus(deps);
      expect(health.status).toBe('degraded');
      expect(health.database).toBe('disconnected');
    });
  });

  describe('createTicket', () => {
    it('normalizes plate & phone, creates ticket, returns wa_link, and publishes queue.changed', async () => {
      const { deps, publishedEvents } = createTestDeps();
      const res = await createTicket(deps, {
        body: {
          license_plate: '  be   1234  ab ',
          customer_whatsapp: '0812-3456-7890',
          customer_name_initial: 'S.R.',
          complaint: 'Ganti oli dan cek rem depan',
        },
        idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      });

      expect(res.isIdempotencyReplay).toBe(false);
      expect(res.ticket.license_plate).toBe('BE 1234 AB');
      expect(res.ticket.ticket_status).toBe('ANTRE');
      expect(res.ticket.tracking_url).toBe(
        'https://servisroda.vercel.app/track/9f84a2c0e71b4d1289ab0123cd45ef67'
      );
      expect(res.ticket.wa_link).toContain('https://wa.me/6281234567890');
      expect(publishedEvents).toHaveLength(1);
      expect(publishedEvents[0]?.event).toBe('queue.changed');
      expect(publishedEvents[0]?.topic).toBe(`workshop:${STAFF_SESSION.workshop_id}`);
      expect(JSON.stringify(publishedEvents)).not.toContain('6281234567890');
    });

    it('replays existing ticket without duplicate broadcast when idempotency key & normalized plate match', async () => {
      const { deps, publishedEvents } = createTestDeps();
      const existing = makeTicketRecord({ license_plate: 'BE 1234 AB' });
      vi.mocked(deps.ticketRepo.findTicketByIdempotencyKey).mockResolvedValueOnce(existing);

      const res = await createTicket(deps, {
        body: {
          license_plate: ' be 1234   ab ',
          customer_whatsapp: '081234567890',
          complaint: 'Ganti oli',
        },
        idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      });

      expect(res.isIdempotencyReplay).toBe(true);
      expect(res.ticket.id).toBe(existing.id);
      expect(deps.ticketRepo.createTicket).not.toHaveBeenCalled();
      expect(publishedEvents).toHaveLength(0);
    });

    it('throws 409 IDEMPOTENCY_KEY_REUSED when idempotency key is reused with different plate', async () => {
      const { deps } = createTestDeps();
      const existing = makeTicketRecord({ license_plate: 'BE 1234 AB' });
      vi.mocked(deps.ticketRepo.findTicketByIdempotencyKey).mockResolvedValueOnce(existing);

      await expect(
        createTicket(deps, {
          body: {
            license_plate: 'B 9999 XYZ',
            customer_whatsapp: '081234567890',
            complaint: 'Servis ringan',
          },
          idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        })
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED',
        httpStatus: 409,
      });
    });

    it('does NOT roll back committed ticket if realtime broadcast fails', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { deps } = createTestDeps({
        realtimePublisher: {
          publish: vi.fn(async () => ({ ok: false as const, error_message: 'timeout' })),
        },
      });

      const res = await createTicket(deps, {
        body: {
          license_plate: 'BE 1234 AB',
          customer_whatsapp: '081234567890',
          complaint: 'Ganti oli',
        },
      });

      expect(res.ticket.ticket_code).toBe('SR-20261127-0001');
      expect(warnSpy).toHaveBeenCalled();
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('6281234567890');
      warnSpy.mockRestore();
    });
  });

  describe('listTickets', () => {
    it('sorts tickets by queue_number and populates allowed_next_statuses and wa_link', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.ticketRepo.listTickets).mockResolvedValueOnce([
        makeTicketRecord({
          id: '44444444-4444-4444-8444-444444444444',
          queue_number: 3,
          ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
          has_pending_approval: true,
        }),
        makeTicketRecord({
          id: '55555555-5555-4555-8555-555555555555',
          queue_number: 1,
          ticket_status: 'DIKERJAKAN',
          has_pending_approval: false,
        }),
      ]);

      const result = await listTickets(deps, { date: '2026-11-27' });
      expect(result.tickets.map((t) => t.queue_number)).toEqual([1, 3]);
      expect(result.tickets[0]?.allowed_next_statuses).toEqual([
        'MENUNGGU_SPAREPART',
        'MENUNGGU_APPROVAL_BIAYA',
        'SELESAI',
      ]);
      expect(result.tickets[1]?.allowed_next_statuses).toEqual([]);
      expect(result.tickets[0]?.wa_link).toContain('https://wa.me/6281234567890');
    });

    it('defaults date filter to today WIB (YYYY-MM-DD) when omitted and sorts queue_date descending then queue_number ascending', async () => {
      const { deps } = createTestDeps();
      const todayWib = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      vi.mocked(deps.ticketRepo.listTickets).mockResolvedValueOnce([
        makeTicketRecord({
          id: '44444444-4444-4444-8444-444444444401',
          queue_date: '2026-11-26',
          queue_number: 1,
        }),
        makeTicketRecord({
          id: '44444444-4444-4444-8444-444444444402',
          queue_date: '2026-11-28',
          queue_number: 2,
        }),
        makeTicketRecord({
          id: '44444444-4444-4444-8444-444444444403',
          queue_date: '2026-11-28',
          queue_number: 1,
        }),
      ]);

      const result = await listTickets(deps, {});
      expect(deps.ticketRepo.listTickets).toHaveBeenCalledWith(
        STAFF_SESSION.workshop_id,
        expect.objectContaining({ date: todayWib })
      );
      expect(
        result.tickets.map((t) => `${t.queue_date}#${t.queue_number}`)
      ).toEqual(['2026-11-28#1', '2026-11-28#2', '2026-11-26#1']);
    });
  });

  describe('getTicketDetail', () => {
    it('throws 403 FORBIDDEN on cross-workshop ticket and 404 NOT_FOUND when missing', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.ticketRepo.getTicketDetailById).mockResolvedValueOnce({
        kind: 'forbidden',
      });
      await expect(
        getTicketDetail(deps, '33333333-3333-4333-8333-333333333333')
      ).rejects.toMatchObject({ code: 'FORBIDDEN', httpStatus: 403 });

      vi.mocked(deps.ticketRepo.getTicketDetailById).mockResolvedValueOnce({
        kind: 'not_found',
      });
      await expect(
        getTicketDetail(deps, '33333333-3333-4333-8333-333333333333')
      ).rejects.toMatchObject({ code: 'NOT_FOUND', httpStatus: 404 });
    });

    it('returns full TicketDetailDto when found', async () => {
      const { deps } = createTestDeps();
      const detail: TicketDetailRecord = {
        ...makeTicketRecord({ ticket_status: 'DIKERJAKAN' }),
        items: [],
        approvals: [],
        timeline: [],
      };
      vi.mocked(deps.ticketRepo.getTicketDetailById).mockResolvedValueOnce({
        kind: 'found',
        ticket: detail,
      });

      const dto = await getTicketDetail(deps, detail.id);
      expect(dto.customer_whatsapp).toBe('6281234567890');
      expect(dto.allowed_next_statuses).toEqual([
        'MENUNGGU_SPAREPART',
        'MENUNGGU_APPROVAL_BIAYA',
        'SELESAI',
      ]);
    });
  });

  describe('updateTicketStatus', () => {
    it('rejects DIBATALKAN in MVP v1 with 409 INVALID_STATUS_TRANSITION without calling repo', async () => {
      const { deps } = createTestDeps();
      await expect(
        updateTicketStatus(deps, {
          ticketId: '33333333-3333-4333-8333-333333333333',
          body: { expected_current_status: 'ANTRE', next_status: 'DIBATALKAN' },
        })
      ).rejects.toMatchObject({ code: 'INVALID_STATUS_TRANSITION', httpStatus: 409 });
      expect(deps.ticketRepo.updateTicketStatus).not.toHaveBeenCalled();
    });

    it('maps stale_state -> 409 STALE_TICKET_STATE and pending_approval_unresolved -> 409 PENDING_APPROVAL_UNRESOLVED', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.ticketRepo.updateTicketStatus).mockResolvedValueOnce({
        kind: 'stale_state',
        current_status: 'SELESAI',
      });
      await expect(
        updateTicketStatus(deps, {
          ticketId: '33333333-3333-4333-8333-333333333333',
          body: { expected_current_status: 'DIKERJAKAN', next_status: 'SELESAI' },
        })
      ).rejects.toMatchObject({ code: 'STALE_TICKET_STATE', httpStatus: 409 });

      vi.mocked(deps.ticketRepo.updateTicketStatus).mockResolvedValueOnce({
        kind: 'pending_approval_unresolved',
      });
      await expect(
        updateTicketStatus(deps, {
          ticketId: '33333333-3333-4333-8333-333333333333',
          body: { next_status: 'DIKERJAKAN' },
        })
      ).rejects.toMatchObject({ code: 'PENDING_APPROVAL_UNRESOLVED', httpStatus: 409 });
    });

    it('updates status to SELESAI, sets ready_at, returns wa_link, and publishes ticket.updated + queue.changed without PII', async () => {
      const { deps, publishedEvents } = createTestDeps();
      const updated = makeTicketRecord({
        ticket_status: 'SELESAI',
        ready_at: null,
        updated_at: '2026-11-27T11:30:00.000Z',
      });
      vi.mocked(deps.ticketRepo.updateTicketStatus).mockResolvedValueOnce({
        kind: 'updated',
        ticket: updated,
      });

      const res = await updateTicketStatus(deps, {
        ticketId: updated.id,
        body: { expected_current_status: 'DIKERJAKAN', next_status: 'SELESAI' },
      });

      expect(res.ticket_status).toBe('SELESAI');
      expect(res.ready_at).toBe('2026-11-27T11:30:00.000Z');
      expect(res.allowed_next_statuses).toEqual(['DIAMBIL']);
      expect(res.wa_link).toContain('https://wa.me/6281234567890');
      expect(publishedEvents.map((e) => e.event)).toEqual([
        'ticket.updated',
        'queue.changed',
      ]);
      expect(JSON.stringify(publishedEvents)).not.toContain('6281234567890');
    });
  });

  describe('addTicketItem', () => {
    it('throws 409 TICKET_LOCKED when repo reports ticket_locked', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.ticketRepo.addTicketItem).mockResolvedValueOnce({
        kind: 'ticket_locked',
        current_status: 'SELESAI',
      });

      await expect(
        addTicketItem(deps, {
          ticketId: '33333333-3333-4333-8333-333333333333',
          body: { item_name: 'Oli MPX2', quantity: 1, price: 55000 },
        })
      ).rejects.toMatchObject({ code: 'TICKET_LOCKED', httpStatus: 409 });
    });
  });

  describe('getPublicTrack', () => {
    it('throws 429 RATE_LIMITED when rate limiter rejects IP', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.rateLimiter.check).mockResolvedValueOnce({
        allowed: false,
        remaining: 0,
        reset_at_epoch_ms: Date.now() + 30_000,
      });

      await expect(
        getPublicTrack(deps, {
          token: '9f84a2c0e71b4d1289ab0123cd45ef67',
          clientIp: '203.0.113.10',
        })
      ).rejects.toMatchObject({ code: 'RATE_LIMITED', httpStatus: 429 });
    });

    it('returns zero-PII PublicTicketDto with masked license plate', async () => {
      const { deps } = createTestDeps();
      vi.mocked(deps.ticketRepo.getPublicTicketByToken).mockResolvedValueOnce({
        workshop_name: 'Bengkel Motor Mandiri',
        workshop_address: 'Jl. Contoh No. 12',
        ticket_code: 'SR-20261127-0001',
        queue_date: '2026-11-27',
        queue_number: 1,
        license_plate: 'BE 1234 AB',
        customer_name_initial: 'S.R.',
        complaint: 'Ganti oli',
        ticket_status: 'DIKERJAKAN',
        ready_at: null,
        picked_up_at: null,
        items: [],
        active_approval: null,
        timeline: [],
      });

      const dto = await getPublicTrack(deps, {
        token: '9f84a2c0e71b4d1289ab0123cd45ef67',
        clientIp: '203.0.113.10',
      });

      expect(dto.license_plate_masked).toBe('BE **** AB');
      expect(JSON.stringify(dto)).not.toContain('customer_whatsapp');
      expect(JSON.stringify(dto)).not.toContain('BE 1234 AB');
    });
  });
});

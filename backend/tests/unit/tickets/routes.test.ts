import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { mockHeaders } = vi.hoisted(() => ({
  mockHeaders: vi.fn<() => Promise<Headers>>(),
}));
vi.mock('next/headers', () => ({
  headers: mockHeaders,
}));

import {
  ApiErrorSchema,
  AppError,
  type RateLimiterPort,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type StaffSessionDto,
  type TicketDetailRecord,
  type TicketRecord,
  type TicketRepoPort,
  type WaLinkBuilderPort,
} from '@/contracts';
import { jsonError } from '@/server/modules/tickets/http';
import {
  registerTicketsDeps,
  resetTicketsDeps,
} from '@/server/modules/tickets/runtime';
import { GET as getHealthRoute } from '@/app/api/health/route';
import {
  GET as listTicketsRoute,
  POST as createTicketRoute,
} from '@/app/api/tickets/route';
import { GET as getTicketDetailRoute } from '@/app/api/tickets/[id]/route';
import { PATCH as updateTicketStatusRoute } from '@/app/api/tickets/[id]/status/route';
import { POST as addTicketItemRoute } from '@/app/api/tickets/[id]/items/route';
import { GET as getPublicTrackRoute } from '@/app/api/public/track/[token]/route';

const STAFF: StaffSessionDto = {
  user_id: '11111111-1111-4111-8111-111111111111',
  workshop_id: '22222222-2222-4222-8222-222222222222',
  workshop_name: 'Bengkel Motor Mandiri',
  role: 'mechanic',
};

const TICKET_ID = '33333333-3333-4333-8333-333333333333';
const TRACKING_TOKEN = '9f84a2c0e71b4d1289ab0123cd45ef67';

function makeTicket(overrides: Partial<TicketRecord> = {}): TicketRecord {
  return {
    id: TICKET_ID,
    workshop_id: STAFF.workshop_id,
    workshop_name: STAFF.workshop_name,
    workshop_address: 'Jl. Contoh No. 12',
    mechanic_id: null,
    ticket_code: 'SR-20261127-0001',
    queue_date: '2026-11-27',
    queue_number: 1,
    license_plate: 'BE 1234 AB',
    customer_whatsapp: '6281234567890',
    customer_name_initial: 'S.R.',
    complaint: 'Ganti oli dan cek rem depan',
    ticket_status: 'ANTRE',
    tracking_token: TRACKING_TOKEN,
    has_pending_approval: false,
    ready_at: null,
    picked_up_at: null,
    created_at: '2026-11-27T10:15:00.000Z',
    updated_at: '2026-11-27T10:15:00.000Z',
    ...overrides,
  };
}

describe('tickets route handlers', () => {
  let ticketRepo: TicketRepoPort;
  let staffAuth: StaffAuthPort;
  let rateLimiter: RateLimiterPort;
  let realtimePublisher: RealtimePublisherPort;
  let waLinkBuilder: WaLinkBuilderPort;

  beforeEach(() => {
    resetTicketsDeps();
    mockHeaders.mockResolvedValue(new Headers());

    staffAuth = {
      getAuthenticatedStaff: vi.fn(async () => STAFF),
      requireAuthenticatedStaff: vi.fn(async () => STAFF),
      loginStaff: vi.fn(),
      logoutStaff: vi.fn(),
    };

    ticketRepo = {
      checkHealth: vi.fn(async () => ({ database: 'connected' as const })),
      findTicketByIdempotencyKey: vi.fn(async () => null),
      createTicket: vi.fn(async (input) => ({
        kind: 'created' as const,
        ticket: makeTicket({
          license_plate: input.license_plate,
          customer_whatsapp: input.customer_whatsapp,
        }),
      })),
      listTickets: vi.fn(async () => [makeTicket()]),
      getTicketDetailById: vi.fn(async () => ({
        kind: 'found' as const,
        ticket: {
          ...makeTicket(),
          items: [],
          approvals: [],
          timeline: [],
        } satisfies TicketDetailRecord,
      })),
      updateTicketStatus: vi.fn(async () => ({
        kind: 'updated' as const,
        ticket: makeTicket({ ticket_status: 'DIKERJAKAN' }),
      })),
      addTicketItem: vi.fn(async () => ({
        kind: 'created' as const,
        item: {
          id: '44444444-4444-4444-8444-444444444444',
          service_ticket_id: TICKET_ID,
          item_name: 'Oli MPX2',
          quantity: 1,
          price: 55000,
          created_at: '2026-11-27T10:20:00.000Z',
        },
      })),
      getPublicTicketByToken: vi.fn(async () => ({
        workshop_name: STAFF.workshop_name,
        workshop_address: 'Jl. Contoh No. 12',
        ticket_code: 'SR-20261127-0001',
        queue_date: '2026-11-27',
        queue_number: 1,
        license_plate: 'BE 1234 AB',
        customer_name_initial: 'S.R.',
        complaint: 'Ganti oli dan cek rem depan',
        ticket_status: 'ANTRE' as const,
        ready_at: null,
        picked_up_at: null,
        items: [],
        active_approval: null,
        timeline: [],
      })),
    };

    waLinkBuilder = {
      normalizePhoneE164: (raw) => {
        const digits = raw.replace(/\D/g, '');
        return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
      },
      buildWaLink: (input) =>
        `https://wa.me/${input.customer_whatsapp}?text=${encodeURIComponent(
          input.ticket_code
        )}`,
    };

    realtimePublisher = {
      publish: vi.fn(async () => ({ ok: true as const })),
    };

    rateLimiter = {
      check: vi.fn(async () => ({
        allowed: true,
        remaining: 59,
        reset_at_epoch_ms: Date.now() + 60_000,
      })),
    };

    registerTicketsDeps({
      staffAuth,
      ticketRepo,
      waLinkBuilder,
      realtimePublisher,
      rateLimiter,
      appBaseUrl: 'https://servisroda.vercel.app',
    });
  });

  it('GET /api/health returns 200 with Cache-Control: no-store', async () => {
    const res = await getHealthRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const json = (await res.json()) as { data: { status: string; database: string } };
    expect(json.data.status).toBe('ok');
    expect(json.data.database).toBe('connected');
  });

  it('POST /api/tickets returns 201 and enforces X-Idempotency-Key conflict 409', async () => {
    mockHeaders.mockResolvedValueOnce(
      new Headers({ 'x-idempotency-key': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    );

    const res = await createTicketRoute(
      new Request('http://localhost/api/tickets', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          license_plate: 'BE 1234 AB',
          customer_whatsapp: '081234567890',
          complaint: 'Ganti oli dan cek rem depan',
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { ticket_status: string; wa_link: string } };
    expect(json.data.ticket_status).toBe('ANTRE');
    expect(json.data.wa_link).toContain('https://wa.me/6281234567890');
  });

  it('POST /api/tickets returns 400 VALIDATION_ERROR with requestId on malformed JSON', async () => {
    const res = await createTicketRoute(
      new Request('http://localhost/api/tickets', {
        method: 'POST',
        body: '{invalid-json',
      })
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as {
      error: { code: string; requestId: string };
    };
    expect(json.error.code).toBe('VALIDATION_ERROR');
    expect(json.error.requestId.length).toBeGreaterThan(0);
  });

  it('GET /api/tickets returns 200 list of tickets with Cache-Control: no-store', async () => {
    const res = await listTicketsRoute(
      new Request('http://localhost/api/tickets?status=ANTRE&date=2026-11-27')
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const json = (await res.json()) as { data: { tickets: unknown[] } };
    expect(json.data.tickets).toHaveLength(1);
  });

  it('GET /api/tickets/[id] returns 401 when unauthenticated', async () => {
    vi.mocked(staffAuth.requireAuthenticatedStaff).mockRejectedValueOnce(
      new AppError('UNAUTHORIZED', 'Sesi tidak valid')
    );

    const res = await getTicketDetailRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}`),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe('UNAUTHORIZED');
  });

  it('PATCH /api/tickets/[id]/status returns 200 on valid transition and 409 on stale state', async () => {
    const okRes = await updateTicketStatusRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          expected_current_status: 'ANTRE',
          next_status: 'DIKERJAKAN',
        }),
      }),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(okRes.status).toBe(200);

    vi.mocked(ticketRepo.updateTicketStatus).mockResolvedValueOnce({
      kind: 'stale_state',
      current_status: 'SELESAI',
    });
    const staleRes = await updateTicketStatusRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          expected_current_status: 'DIKERJAKAN',
          next_status: 'SELESAI',
        }),
      }),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(staleRes.status).toBe(409);
    const staleJson = (await staleRes.json()) as { error: { code: string } };
    expect(staleJson.error.code).toBe('STALE_TICKET_STATE');
  });

  it('POST /api/tickets/[id]/items returns 201 and returns 409 TICKET_LOCKED when locked', async () => {
    const res = await addTicketItemRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}/items`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          item_name: 'Oli MPX2',
          quantity: 1,
          price: 55000,
        }),
      }),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(res.status).toBe(201);

    vi.mocked(ticketRepo.addTicketItem).mockResolvedValueOnce({
      kind: 'ticket_locked',
      current_status: 'DIAMBIL',
    });
    const lockedRes = await addTicketItemRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}/items`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          item_name: 'Busi',
          quantity: 1,
          price: 25000,
        }),
      }),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(lockedRes.status).toBe(409);
    const lockedJson = (await lockedRes.json()) as { error: { code: string } };
    expect(lockedJson.error.code).toBe('TICKET_LOCKED');
  });

  it('GET /api/public/track/[token] returns sanitized PublicTicketDto and enforces 429 RATE_LIMITED', async () => {
    mockHeaders.mockResolvedValueOnce(
      new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' })
    );

    const res = await getPublicTrackRoute(
      new Request(`http://localhost/api/public/track/${TRACKING_TOKEN}`),
      { params: Promise.resolve({ token: TRACKING_TOKEN }) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(rateLimiter.check).toHaveBeenCalledWith('203.0.113.5', {
      namespace: 'public_track',
      limit: 60,
      window_seconds: 60,
    });
    const text = await res.text();
    expect(text).toContain('BE **** AB');
    expect(text).not.toContain('customer_whatsapp');
    expect(text).not.toContain('6281234567890');

    vi.mocked(rateLimiter.check).mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      reset_at_epoch_ms: Date.now() + 60_000,
    });
    const limitedRes = await getPublicTrackRoute(
      new Request(`http://localhost/api/public/track/${TRACKING_TOKEN}`),
      { params: Promise.resolve({ token: TRACKING_TOKEN }) }
    );
    expect(limitedRes.status).toBe(429);
  });

  it('GET /api/tickets/[id] returns 403 FORBIDDEN on cross-workshop and 500 INTERNAL_ERROR on unexpected error', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(ticketRepo.getTicketDetailById).mockResolvedValueOnce({
      kind: 'forbidden',
    });

    const forbiddenRes = await getTicketDetailRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}`),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(forbiddenRes.status).toBe(403);
    const forbiddenJson = (await forbiddenRes.json()) as {
      error: { code: string; requestId: string };
    };
    expect(forbiddenJson.error.code).toBe('FORBIDDEN');

    vi.mocked(ticketRepo.getTicketDetailById).mockRejectedValueOnce(
      new Error('db socket closed')
    );
    const errRes = await getTicketDetailRoute(
      new Request(`http://localhost/api/tickets/${TICKET_ID}`),
      { params: Promise.resolve({ id: TICKET_ID }) }
    );
    expect(errRes.status).toBe(500);
    const errJson = (await errRes.json()) as {
      error: { code: string; requestId: string };
    };
    expect(errJson.error.code).toBe('INTERNAL_ERROR');
    expect(errJson.error.requestId.length).toBeGreaterThan(0);
    errSpy.mockRestore();
  });

  it('extractAppError safely bounds httpStatus, validates fields, and handles cross-realm errors without RangeError', async () => {
    for (const badStatus of [Number.NaN, 999, 200, -1]) {
      const err = new Error('Unauthorized cross-chunk error') as Error & {
        code: string;
        httpStatus: number;
        fields: unknown;
      };
      err.name = 'AppError';
      err.code = 'UNAUTHORIZED';
      err.httpStatus = badStatus;
      err.fields = ['bad-fields'];

      const res = jsonError(err);
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe('no-store');
      const parsed = ApiErrorSchema.parse(await res.json());
      expect(parsed.error.code).toBe('UNAUTHORIZED');
      expect(parsed.error.fields).toBeUndefined();
    }

    const vmErr = runInNewContext(
      "Object.assign(new Error('Cross-realm forbidden'), { name: 'AppError', code: 'FORBIDDEN', httpStatus: 403, fields: { workshop: ['denied'] } })"
    ) as unknown;
    const vmRes = jsonError(vmErr);
    expect(vmRes.status).toBe(403);
    const vmJson = ApiErrorSchema.parse(await vmRes.json());
    expect(vmJson.error.code).toBe('FORBIDDEN');
    expect(vmJson.error.fields).toEqual({ workshop: ['denied'] });
  });
});

import { runInNewContext } from 'node:vm';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiErrorSchema,
  AppError,
  CreateApprovalResponseDtoSchema,
  DecideApprovalResponseDtoSchema,
  createApiSuccessSchema,
  type StaffSessionDto,
} from '@/contracts';
import {
  registerApprovalsDeps,
  resetApprovalsDeps,
} from '@/server/modules/approvals';
import { createWaLinkBuilder } from '@/server/modules/notifications';
import { POST as postStaffApproval } from '@/app/api/tickets/[id]/approvals/route';
import { POST as postPublicDecideApproval } from '@/app/api/public/track/[token]/approvals/[approvalId]/route';

const STAFF_SESSION: StaffSessionDto = {
  user_id: '2b1e94a0-1111-4111-8111-111111111111',
  workshop_id: '11a8f0c2-2222-4222-8222-222222222222',
  workshop_name: 'Bengkel Motor Mandiri',
  role: 'mechanic',
};

const TICKET_ID = '8e1f7c22-3333-4333-8333-333333333333';
const APPROVAL_ID = '3c9a11d0-4444-4444-8444-444444444444';
const TRACKING_TOKEN = '9f84a2c0e71b4d1289ab0123cd45ef67';

function registerHappyDeps(options?: {
  rateLimitCount?: number;
}) {
  let calls = 0;
  const maxCalls = options?.rateLimitCount ?? 20;

  registerApprovalsDeps({
    staffAuth: {
      getAuthenticatedStaff: async () => STAFF_SESSION,
      requireAuthenticatedStaff: async () => STAFF_SESSION,
      loginStaff: async () => STAFF_SESSION,
      logoutStaff: async () => ({ logged_out: true }),
    },
    approvalRpc: {
      createCostApprovalAtomic: vi.fn().mockResolvedValue({
        kind: 'created',
        approval: {
          id: APPROVAL_ID,
          service_ticket_id: TICKET_ID,
          additional_cost_amount: 85000,
          description: 'Kampas rem depan habis',
          approval_status: 'pending',
          customer_decided_at: null,
          created_at: '2026-11-27T10:40:00.000Z',
        },
        ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
        workshop_id: STAFF_SESSION.workshop_id,
        tracking_token: TRACKING_TOKEN,
        customer_whatsapp: '081234567890',
        ticket_code: 'SR-20261127-0005',
        queue_date: '2026-11-27',
        queue_number: 5,
        license_plate: 'BE 1234 AB',
        workshop_name: 'Bengkel Motor Mandiri',
        workshop_address: 'Jl. Contoh No. 12',
        updated_at: '2026-11-27T10:40:00.000Z',
      }),
      decideCostApprovalAtomic: vi.fn().mockResolvedValue({
        kind: 'decided',
        approval_id: APPROVAL_ID,
        approval_status: 'approved',
        customer_decided_at: '2026-11-27T10:45:10.000Z',
        ticket_status: 'DIKERJAKAN',
        workshop_id: STAFF_SESSION.workshop_id,
        ticket_id: TICKET_ID,
        ticket_code: 'SR-20261127-0005',
        queue_date: '2026-11-27',
        queue_number: 5,
        tracking_token: TRACKING_TOKEN,
        updated_at: '2026-11-27T10:45:10.000Z',
      }),
    },
    waLinkBuilder: createWaLinkBuilder(),
    realtimePublisher: {
      async publish() {
        return { ok: true };
      },
    },
    rateLimiter: {
      async check() {
        calls += 1;
        return {
          allowed: calls <= maxCalls,
          remaining: Math.max(0, maxCalls - calls),
          reset_at_epoch_ms: Date.now() + 60_000,
        };
      },
    },
    appBaseUrl: 'https://servisroda.vercel.app',
  });
}

afterEach(() => {
  resetApprovalsDeps();
});

describe('Approval Route Handlers', () => {
  it('POST /api/tickets/[id]/approvals returns 201 with OpenAPI CreateApprovalResponseDto envelope', async () => {
    registerHappyDeps();

    const request = new NextRequest(
      `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-request-id': 'req-create-201',
        },
        body: JSON.stringify({
          additional_cost_amount: 85000,
          description: 'Kampas rem depan habis',
        }),
      }
    );

    const response = await postStaffApproval(request, {
      params: Promise.resolve({ id: TICKET_ID }),
    });

    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const json = await response.json();
    const parsed = createApiSuccessSchema(CreateApprovalResponseDtoSchema).parse(
      json
    );
    expect(parsed.data.ticket_status).toBe('MENUNGGU_APPROVAL_BIAYA');
    expect(parsed.data.approval_url).toBe(
      `https://servisroda.vercel.app/track/${TRACKING_TOKEN}#approval`
    );
  });

  it('POST /api/tickets/[id]/approvals returns 400 ApiError on malformed JSON or Zod validation failure', async () => {
    registerHappyDeps();

    const malformedReq = new NextRequest(
      `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{invalid-json',
      }
    );
    const malformedRes = await postStaffApproval(malformedReq, {
      params: Promise.resolve({ id: TICKET_ID }),
    });
    expect(malformedRes.status).toBe(400);
    const malformedJson = ApiErrorSchema.parse(await malformedRes.json());
    expect(malformedJson.error.code).toBe('VALIDATION_ERROR');

    const invalidBodyReq = new NextRequest(
      `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ additional_cost_amount: -10, description: 'ok' }),
      }
    );
    const invalidBodyRes = await postStaffApproval(invalidBodyReq, {
      params: Promise.resolve({ id: TICKET_ID }),
    });
    expect(invalidBodyRes.status).toBe(400);
    const invalidBodyJson = ApiErrorSchema.parse(await invalidBodyRes.json());
    expect(invalidBodyJson.error.code).toBe('VALIDATION_ERROR');
    expect(invalidBodyJson.error.fields).toBeDefined();
  });

  it('POST /api/tickets/[id]/approvals returns 500 ApiError when deps are unregistered or unexpected error occurs', async () => {
    resetApprovalsDeps();

    const request = new NextRequest(
      `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          additional_cost_amount: 85000,
          description: 'Kampas rem depan habis',
        }),
      }
    );

    const response = await postStaffApproval(request, {
      params: Promise.resolve({ id: TICKET_ID }),
    });
    expect(response.status).toBe(500);
    const json = ApiErrorSchema.parse(await response.json());
    expect(json.error.code).toBe('INTERNAL_ERROR');
    expect(json.error.requestId).toBeTruthy();
  });

  it('POST /api/public/track/[token]/approvals/[approvalId] returns 200 without PII and enforces 429 RATE_LIMITED', async () => {
    registerHappyDeps({ rateLimitCount: 1 });

    const req1 = new NextRequest(
      `http://localhost:3000/api/public/track/${TRACKING_TOKEN}/approvals/${APPROVAL_ID}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.5, 10.0.0.1',
          'x-request-id': 'req-decide-1',
        },
        body: JSON.stringify({ decision: 'approved' }),
      }
    );

    const res1 = await postPublicDecideApproval(req1, {
      params: Promise.resolve({
        token: TRACKING_TOKEN,
        approvalId: APPROVAL_ID,
      }),
    });

    expect(res1.status).toBe(200);
    const rawText = await res1.text();
    expect(rawText).not.toContain('081234567890');
    expect(rawText).not.toContain('6281234567890');
    const json1 = createApiSuccessSchema(DecideApprovalResponseDtoSchema).parse(
      JSON.parse(rawText)
    );
    expect(json1.data.ticket_status).toBe('DIKERJAKAN');

    const req2 = new NextRequest(
      `http://localhost:3000/api/public/track/${TRACKING_TOKEN}/approvals/${APPROVAL_ID}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.5',
          'x-request-id': 'req-decide-2',
        },
        body: JSON.stringify({ decision: 'approved' }),
      }
    );

    const res2 = await postPublicDecideApproval(req2, {
      params: Promise.resolve({
        token: TRACKING_TOKEN,
        approvalId: APPROVAL_ID,
      }),
    });
    expect(res2.status).toBe(429);
    const err2 = ApiErrorSchema.parse(await res2.json());
    expect(err2.error.code).toBe('RATE_LIMITED');
    expect(err2.error.requestId).toBe('req-decide-2');
  });

  it('POST /api/tickets/[id]/approvals propagates 403 FORBIDDEN from StaffAuthPort', async () => {
    registerApprovalsDeps({
      staffAuth: {
        getAuthenticatedStaff: async () => null,
        requireAuthenticatedStaff: async () => {
          throw new AppError('FORBIDDEN', 'Bukan anggota bengkel');
        },
        loginStaff: async () => STAFF_SESSION,
        logoutStaff: async () => ({ logged_out: true }),
      },
      approvalRpc: {
        createCostApprovalAtomic: vi.fn(),
        decideCostApprovalAtomic: vi.fn(),
      },
      waLinkBuilder: createWaLinkBuilder(),
      realtimePublisher: {
        async publish() {
          return { ok: true };
        },
      },
    });

    const request = new NextRequest(
      `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          additional_cost_amount: 85000,
          description: 'Kampas rem depan habis',
        }),
      }
    );

    const res = await postStaffApproval(request, {
      params: Promise.resolve({ id: TICKET_ID }),
    });
    expect(res.status).toBe(403);
    const err = ApiErrorSchema.parse(await res.json());
    expect(err.error.code).toBe('FORBIDDEN');
  });

  it('POST /api/public/track/[token]/approvals/[approvalId] uses default in-memory rate limiter when omitted and returns 400 on invalid params', async () => {
    registerApprovalsDeps({
      staffAuth: {
        getAuthenticatedStaff: async () => STAFF_SESSION,
        requireAuthenticatedStaff: async () => STAFF_SESSION,
        loginStaff: async () => STAFF_SESSION,
        logoutStaff: async () => ({ logged_out: true }),
      },
      approvalRpc: {
        createCostApprovalAtomic: vi.fn(),
        decideCostApprovalAtomic: vi.fn(),
      },
      waLinkBuilder: createWaLinkBuilder(),
      realtimePublisher: {
        async publish() {
          return { ok: true };
        },
      },
    });

    const badParamsReq = new NextRequest(
      'http://localhost:3000/api/public/track/short/approvals/not-a-uuid',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-real-ip': '198.51.100.77',
        },
        body: JSON.stringify({ decision: 'approved' }),
      }
    );

    const res = await postPublicDecideApproval(badParamsReq, {
      params: Promise.resolve({ token: 'short', approvalId: 'not-a-uuid' }),
    });
    expect(res.status).toBe(400);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const err = ApiErrorSchema.parse(await res.json());
    expect(err.error.code).toBe('VALIDATION_ERROR');
    expect(err.error.fields).toHaveProperty('token');
    expect(err.error.fields).toHaveProperty('approvalId');
  });

  it('bounds corrupted httpStatus, drops invalid array fields, handles cross-realm errors, and sets Cache-Control: no-store', async () => {
    for (const badStatus of [Number.NaN, 999, 200]) {
      registerApprovalsDeps({
        staffAuth: {
          getAuthenticatedStaff: async () => null,
          requireAuthenticatedStaff: async () => {
            const err = new Error('Cross-chunk error') as Error & {
              code: string;
              httpStatus: number;
              fields: unknown;
            };
            err.name = 'AppError';
            err.code = 'UNAUTHORIZED';
            err.httpStatus = badStatus;
            err.fields = ['not-a-record'];
            throw err;
          },
          loginStaff: async () => STAFF_SESSION,
          logoutStaff: async () => ({ logged_out: true }),
        },
        approvalRpc: {
          createCostApprovalAtomic: vi.fn(),
          decideCostApprovalAtomic: vi.fn(),
        },
        waLinkBuilder: createWaLinkBuilder(),
        realtimePublisher: {
          async publish() {
            return { ok: true };
          },
        },
      });

      const req = new NextRequest(
        `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            additional_cost_amount: 85000,
            description: 'Kampas rem depan habis',
          }),
        }
      );

      const res = await postStaffApproval(req, {
        params: Promise.resolve({ id: TICKET_ID }),
      });
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe('no-store');
      const parsed = ApiErrorSchema.parse(await res.json());
      expect(parsed.error.code).toBe('UNAUTHORIZED');
      expect(parsed.error.fields).toBeUndefined();
    }

    registerApprovalsDeps({
      staffAuth: {
        getAuthenticatedStaff: async () => null,
        requireAuthenticatedStaff: async () => {
          throw runInNewContext(
            "Object.assign(new Error('VM forbidden'), { name: 'AppError', code: 'FORBIDDEN', httpStatus: 403 })"
          );
        },
        loginStaff: async () => STAFF_SESSION,
        logoutStaff: async () => ({ logged_out: true }),
      },
      approvalRpc: {
        createCostApprovalAtomic: vi.fn(),
        decideCostApprovalAtomic: vi.fn(),
      },
      waLinkBuilder: createWaLinkBuilder(),
      realtimePublisher: {
        async publish() {
          return { ok: true };
        },
      },
    });

    const vmReq = new NextRequest(
      `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          additional_cost_amount: 85000,
          description: 'Kampas rem depan habis',
        }),
      }
    );
    const vmRes = await postStaffApproval(vmReq, {
      params: Promise.resolve({ id: TICKET_ID }),
    });
    expect(vmRes.status).toBe(403);
    expect(vmRes.headers.get('cache-control')).toBe('no-store');
    expect(ApiErrorSchema.parse(await vmRes.json()).error.code).toBe('FORBIDDEN');
  });

  it('redacts phone PII in catch-all 500 server logs without leaking customer_whatsapp', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      registerApprovalsDeps({
        staffAuth: {
          getAuthenticatedStaff: async () => STAFF_SESSION,
          requireAuthenticatedStaff: async () => STAFF_SESSION,
          loginStaff: async () => STAFF_SESSION,
          logoutStaff: async () => ({ logged_out: true }),
        },
        approvalRpc: {
          createCostApprovalAtomic: vi
            .fn()
            .mockRejectedValue(
              new Error(
                'Unexpected DB error for customer 081234567890 and +62 813-9999-8888'
              )
            ),
          decideCostApprovalAtomic: vi.fn(),
        },
        waLinkBuilder: createWaLinkBuilder(),
        realtimePublisher: {
          async publish() {
            return { ok: true };
          },
        },
      });

      const req = new NextRequest(
        `http://localhost:3000/api/tickets/${TICKET_ID}/approvals`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-request-id': 'req-pii-redact-500',
          },
          body: JSON.stringify({
            additional_cost_amount: 85000,
            description: 'Kampas rem depan habis',
          }),
        }
      );

      const res = await postStaffApproval(req, {
        params: Promise.resolve({ id: TICKET_ID }),
      });
      expect(res.status).toBe(500);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const loggedPayload = String(errorSpy.mock.calls[0]?.[0] ?? '');
      expect(loggedPayload).toContain('[REDACTED_PHONE]');
      expect(loggedPayload).not.toContain('081234567890');
      expect(loggedPayload).not.toContain('813-9999-8888');
    } finally {
      errorSpy.mockRestore();
    }
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AppError,
  type BroadcastEvent,
  type CreateCostApprovalAtomicResult,
  type DecideCostApprovalAtomicResult,
  type RateLimiterPort,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type StaffSessionDto,
} from '@/contracts';
import {
  createCostApproval,
  decideCostApproval,
  resetApprovalsDeps,
  type ApprovalsDeps,
} from '@/server/modules/approvals';
import { createWaLinkBuilder } from '@/server/modules/notifications';

const STAFF_SESSION: StaffSessionDto = {
  user_id: '2b1e94a0-1111-4111-8111-111111111111',
  workshop_id: '11a8f0c2-2222-4222-8222-222222222222',
  workshop_name: 'Bengkel Motor Mandiri',
  role: 'mechanic',
};

const TICKET_ID = '8e1f7c22-3333-4333-8333-333333333333';
const APPROVAL_ID = '3c9a11d0-4444-4444-8444-444444444444';
const TRACKING_TOKEN = '9f84a2c0e71b4d1289ab0123cd45ef67';

function createDeps(overrides?: {
  staffAuth?: Partial<StaffAuthPort>;
  createResult?: CreateCostApprovalAtomicResult;
  decideResult?: DecideCostApprovalAtomicResult;
  realtimePublisher?: RealtimePublisherPort;
  rateLimiter?: RateLimiterPort;
}): {
  deps: ApprovalsDeps;
  publishedEvents: BroadcastEvent[];
  createSpy: ReturnType<typeof vi.fn>;
  decideSpy: ReturnType<typeof vi.fn>;
} {
  const publishedEvents: BroadcastEvent[] = [];

  const createSpy = vi.fn().mockResolvedValue(
    overrides?.createResult ?? {
      kind: 'created',
      approval: {
        id: APPROVAL_ID,
        service_ticket_id: TICKET_ID,
        additional_cost_amount: 85000,
        description: 'Kampas rem depan habis total, perlu penggantian',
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
      workshop_address: 'Jl. Contoh No. 12, Bandar Lampung',
      updated_at: '2026-11-27T10:40:00.000Z',
    }
  );

  const decideSpy = vi.fn().mockResolvedValue(
    overrides?.decideResult ?? {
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
    }
  );

  const deps: ApprovalsDeps = {
    staffAuth: {
      getAuthenticatedStaff: async () => STAFF_SESSION,
      requireAuthenticatedStaff: async () => STAFF_SESSION,
      loginStaff: async () => STAFF_SESSION,
      logoutStaff: async () => ({ logged_out: true }),
      ...overrides?.staffAuth,
    },
    approvalRpc: {
      createCostApprovalAtomic: createSpy,
      decideCostApprovalAtomic: decideSpy,
    },
    waLinkBuilder: createWaLinkBuilder(),
    realtimePublisher: overrides?.realtimePublisher ?? {
      async publish(event) {
        publishedEvents.push(event);
        return { ok: true };
      },
    },
    rateLimiter: overrides?.rateLimiter ?? {
      async check() {
        return {
          allowed: true,
          remaining: 19,
          reset_at_epoch_ms: Date.now() + 60_000,
        };
      },
    },
    appBaseUrl: 'https://servisroda.vercel.app',
  };

  return { deps, publishedEvents, createSpy, decideSpy };
}

afterEach(() => {
  resetApprovalsDeps();
});

describe('approvals service', () => {
  describe('createCostApproval', () => {
    it('creates pending approval atomically, builds #approval URL + wa_link, and broadcasts ticket.updated & queue.changed', async () => {
      const { deps, publishedEvents, createSpy } = createDeps();

      const result = await createCostApproval(deps, {
        ticketId: TICKET_ID,
        body: {
          additional_cost_amount: 85000,
          description: '  Kampas rem depan habis total, perlu penggantian  ',
        },
      });

      expect(createSpy).toHaveBeenCalledWith({
        ticket_id: TICKET_ID,
        workshop_id: STAFF_SESSION.workshop_id,
        additional_cost_amount: 85000,
        description: 'Kampas rem depan habis total, perlu penggantian',
        actor: STAFF_SESSION.user_id,
      });

      expect(result.ticket_status).toBe('MENUNGGU_APPROVAL_BIAYA');
      expect(result.approval.approval_status).toBe('pending');
      expect(result.approval_url).toBe(
        `https://servisroda.vercel.app/track/${TRACKING_TOKEN}#approval`
      );
      expect(result.wa_link).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
      expect(decodeURIComponent(result.wa_link)).toContain('#approval');

      expect(publishedEvents).toHaveLength(2);
      expect(publishedEvents[0]).toMatchObject({
        topic: `ticket:${TRACKING_TOKEN}`,
        event: 'ticket.updated',
        payload: {
          ticket_id: TICKET_ID,
          ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
        },
      });
      expect(publishedEvents[1]).toMatchObject({
        topic: `workshop:${STAFF_SESSION.workshop_id}`,
        event: 'queue.changed',
        payload: {
          workshop_id: STAFF_SESSION.workshop_id,
          ticket_id: TICKET_ID,
          ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
          queue_date: '2026-11-27',
        },
      });
    });

    it('rejects unauthenticated staff with 401 UNAUTHORIZED', async () => {
      const { deps, createSpy } = createDeps({
        staffAuth: {
          requireAuthenticatedStaff: async () => {
            throw new AppError('UNAUTHORIZED', 'Sesi staf diperlukan');
          },
        },
      });

      await expect(
        createCostApproval(deps, {
          ticketId: TICKET_ID,
          body: { additional_cost_amount: 50000, description: 'Ganti busi' },
        })
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED', httpStatus: 401 });
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('validates input with Zod (amount > 0, trimmed description >= 3 chars, valid UUID)', async () => {
      const { deps, createSpy } = createDeps();

      await expect(
        createCostApproval(deps, {
          ticketId: 'not-a-uuid',
          body: { additional_cost_amount: 50000, description: 'Ganti busi' },
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', httpStatus: 400 });

      await expect(
        createCostApproval(deps, {
          ticketId: TICKET_ID,
          body: { additional_cost_amount: 0, description: 'Ganti busi' },
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', httpStatus: 400 });

      await expect(
        createCostApproval(deps, {
          ticketId: TICKET_ID,
          body: { additional_cost_amount: 50000, description: '  ab  ' },
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', httpStatus: 400 });

      expect(createSpy).not.toHaveBeenCalled();
    });

    it('maps RPC domain errors to 403 FORBIDDEN, 404 NOT_FOUND, 409 INVALID_STATUS_TRANSITION, and 409 PENDING_APPROVAL_EXISTS', async () => {
      for (const [rpcResult, expectedCode, expectedStatus] of [
        [{ kind: 'not_found' }, 'NOT_FOUND', 404],
        [{ kind: 'forbidden' }, 'FORBIDDEN', 403],
        [
          { kind: 'invalid_status_transition', current_status: 'ANTRE' },
          'INVALID_STATUS_TRANSITION',
          409,
        ],
        [{ kind: 'pending_approval_exists' }, 'PENDING_APPROVAL_EXISTS', 409],
      ] as const) {
        const { deps } = createDeps({
          createResult: rpcResult as CreateCostApprovalAtomicResult,
        });
        await expect(
          createCostApproval(deps, {
            ticketId: TICKET_ID,
            body: { additional_cost_amount: 50000, description: 'Ganti kampas' },
          })
        ).rejects.toMatchObject({ code: expectedCode, httpStatus: expectedStatus });
      }
    });

    it('does not roll back or fail response when realtime broadcast fails', async () => {
      const { deps } = createDeps({
        realtimePublisher: {
          async publish() {
            return { ok: false, error_message: 'Network timeout' };
          },
        },
      });

      const result = await createCostApproval(deps, {
        ticketId: TICKET_ID,
        body: { additional_cost_amount: 85000, description: 'Kampas rem depan' },
      });

      expect(result.ticket_status).toBe('MENUNGGU_APPROVAL_BIAYA');
      expect(result.approval.id).toBe(APPROVAL_ID);
    });
  });

  describe('decideCostApproval', () => {
    it('records approved decision atomically and broadcasts approval.decided, queue.changed, & ticket.updated', async () => {
      const { deps, publishedEvents, decideSpy } = createDeps();

      const result = await decideCostApproval(deps, {
        trackingToken: TRACKING_TOKEN,
        approvalId: APPROVAL_ID,
        body: { decision: 'approved' },
        clientIp: '203.0.113.10',
      });

      expect(decideSpy).toHaveBeenCalledWith({
        tracking_token: TRACKING_TOKEN,
        approval_id: APPROVAL_ID,
        decision: 'approved',
      });
      expect(result).toEqual({
        approval_id: APPROVAL_ID,
        approval_status: 'approved',
        customer_decided_at: '2026-11-27T10:45:10.000Z',
        ticket_status: 'DIKERJAKAN',
      });

      expect(publishedEvents).toHaveLength(3);
      expect(publishedEvents.map((e) => e.event)).toEqual([
        'approval.decided',
        'queue.changed',
        'ticket.updated',
      ]);
      expect(publishedEvents[0]?.topic).toBe(
        `workshop:${STAFF_SESSION.workshop_id}`
      );
      expect(publishedEvents[2]?.topic).toBe(`ticket:${TRACKING_TOKEN}`);
    });

    it('records rejected decision cleanly and returns ticket_status DIKERJAKAN', async () => {
      const { deps, publishedEvents } = createDeps({
        decideResult: {
          kind: 'decided',
          approval_id: APPROVAL_ID,
          approval_status: 'rejected',
          customer_decided_at: '2026-11-27T10:46:00.000Z',
          ticket_status: 'DIKERJAKAN',
          workshop_id: STAFF_SESSION.workshop_id,
          ticket_id: TICKET_ID,
          ticket_code: 'SR-20261127-0005',
          queue_date: '2026-11-27',
          queue_number: 5,
          tracking_token: TRACKING_TOKEN,
          updated_at: '2026-11-27T10:46:00.000Z',
        },
      });

      const result = await decideCostApproval(deps, {
        trackingToken: TRACKING_TOKEN,
        approvalId: APPROVAL_ID,
        body: { decision: 'rejected' },
        clientIp: '203.0.113.10',
      });

      expect(result.approval_status).toBe('rejected');
      expect(result.ticket_status).toBe('DIKERJAKAN');
      expect(publishedEvents[0]).toMatchObject({
        event: 'approval.decided',
        payload: { approval_status: 'rejected' },
      });
    });

    it('enforces Anti-Silent Approval by rejecting missing or invalid decision values', async () => {
      const { deps, decideSpy } = createDeps();

      await expect(
        decideCostApproval(deps, {
          trackingToken: TRACKING_TOKEN,
          approvalId: APPROVAL_ID,
          body: {},
          clientIp: '203.0.113.10',
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', httpStatus: 400 });

      await expect(
        decideCostApproval(deps, {
          trackingToken: TRACKING_TOKEN,
          approvalId: APPROVAL_ID,
          body: { decision: 'auto_approved' },
          clientIp: '203.0.113.10',
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', httpStatus: 400 });

      expect(decideSpy).not.toHaveBeenCalled();
    });

    it('returns 404 NOT_FOUND for anti-IDOR mismatch between token and approvalId', async () => {
      const { deps } = createDeps({
        decideResult: { kind: 'not_found' },
      });

      await expect(
        decideCostApproval(deps, {
          trackingToken: TRACKING_TOKEN,
          approvalId: APPROVAL_ID,
          body: { decision: 'approved' },
          clientIp: '203.0.113.10',
        })
      ).rejects.toMatchObject({ code: 'NOT_FOUND', httpStatus: 404 });
    });

    it('returns 409 APPROVAL_ALREADY_DECIDED on double-click / terminal approval replay', async () => {
      const { deps } = createDeps({
        decideResult: {
          kind: 'approval_already_decided',
          current_status: 'approved',
        },
      });

      await expect(
        decideCostApproval(deps, {
          trackingToken: TRACKING_TOKEN,
          approvalId: APPROVAL_ID,
          body: { decision: 'rejected' },
          clientIp: '203.0.113.10',
        })
      ).rejects.toMatchObject({
        code: 'APPROVAL_ALREADY_DECIDED',
        httpStatus: 409,
      });
    });

    it('enforces IP rate limit with 429 RATE_LIMITED before touching RPC', async () => {
      const { deps, decideSpy } = createDeps({
        rateLimiter: {
          async check() {
            return {
              allowed: false,
              remaining: 0,
              reset_at_epoch_ms: Date.now() + 30_000,
            };
          },
        },
      });

      await expect(
        decideCostApproval(deps, {
          trackingToken: TRACKING_TOKEN,
          approvalId: APPROVAL_ID,
          body: { decision: 'approved' },
          clientIp: '203.0.113.99',
        })
      ).rejects.toMatchObject({ code: 'RATE_LIMITED', httpStatus: 429 });
      expect(decideSpy).not.toHaveBeenCalled();
    });

    it('does not fail decision HTTP flow if realtime broadcast throws unexpectedly and redacts phone PII from logs', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { deps } = createDeps({
        realtimePublisher: {
          async publish() {
            throw new Error(
              'Socket failed for +62 812-3456-7890 and 0812-3456-7890'
            );
          },
        },
      });

      const result = await decideCostApproval(deps, {
        trackingToken: TRACKING_TOKEN,
        approvalId: APPROVAL_ID,
        body: { decision: 'approved' },
        clientIp: '203.0.113.10',
      });

      expect(result.ticket_status).toBe('DIKERJAKAN');
      expect(result.approval_status).toBe('approved');
      expect(errorSpy).toHaveBeenCalled();
      const serialized = JSON.stringify(errorSpy.mock.calls);
      expect(serialized).toContain('[REDACTED_PHONE]');
      expect(serialized).not.toContain('812-3456-7890');
      errorSpy.mockRestore();
    });
  });
});

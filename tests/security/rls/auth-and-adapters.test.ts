import { runInNewContext } from 'node:vm';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  ApiErrorSchema,
  AppError,
  StaffLogoutResponseDtoSchema,
  StaffSessionDtoSchema,
  type RateLimiterPort,
  type StaffAuthPort,
  type StaffSessionDto,
} from '@/contracts';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { POST as logoutPost } from '@/app/api/auth/logout/route';
import { SupabaseApprovalRpcAdapter } from '@/server/db/approval-rpc-adapter';
import { SupabaseStaffAuthAdapter } from '@/server/db/auth-adapter';
import { buildStaffCookieOptions } from '@/server/db/client';
import { STAFF_SESSION_COOKIE_MAX_AGE_SECONDS } from '@/server/db/env';
import { refreshSupabaseSessionInProxy } from '@/server/db/proxy-session';
import {
  extractClientIp,
  InMemoryRateLimiter,
} from '@/server/db/rate-limiter';
import {
  createErrorResponse,
  setAuthRuntimeOverride,
} from '@/server/db/runtime';
import { SupabaseTicketRepoAdapter } from '@/server/db/ticket-repo-adapter';

const WORKSHOP_ID = '11111111-1111-4111-8111-111111111101';
const USER_ID = '22222222-2222-4222-8222-222222222201';
const TICKET_ID = '44444444-4444-4444-8444-444444444401';
const APPROVAL_ID = '55555555-5555-4555-8555-555555555501';

afterEach(() => {
  setAuthRuntimeOverride(null);
  vi.restoreAllMocks();
});

describe('Cookie & Proxy Session Refresh (@supabase/ssr)', () => {
  it('enforces 30-day persistent httpOnly cookie options and preserves maxAge=0 on deletion', () => {
    const loginCookie = buildStaffCookieOptions({ path: '/' }, true);
    expect(loginCookie.httpOnly).toBe(true);
    expect(loginCookie.sameSite).toBe('lax');
    expect(loginCookie.secure).toBe(true);
    expect(loginCookie.maxAge).toBe(STAFF_SESSION_COOKIE_MAX_AGE_SECONDS);
    expect(loginCookie.maxAge).toBe(60 * 60 * 24 * 30);

    const deletedCookie = buildStaffCookieOptions({ maxAge: 0 }, false);
    expect(deletedCookie.maxAge).toBe(0);
    expect(deletedCookie.httpOnly).toBe(true);
    expect(deletedCookie.secure).toBe(false);
  });

  it('proxy calls getUser() (never getSession()) when Supabase env is configured', async () => {
    const getUser = vi
      .fn()
      .mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    const req = new NextRequest('http://localhost:3000/api/tickets');

    const res = await refreshSupabaseSessionInProxy(
      req,
      () => ({ auth: { getUser } }),
      () => true
    );

    expect(getUser).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
  });

  it('proxy safely passes through when Supabase public env is not configured', async () => {
    const factory = vi.fn();
    const req = new NextRequest('http://localhost:3000/api/health');

    const res = await refreshSupabaseSessionInProxy(req, factory, () => false);

    expect(factory).not.toHaveBeenCalled();
    expect(res.status).toBe(200);
  });
});

describe('Auth Routes (/api/auth/login & /api/auth/logout)', () => {
  it('POST /api/auth/login rejects invalid JSON and Zod validation errors with 400 VALIDATION_ERROR', async () => {
    setAuthRuntimeOverride({
      rateLimiter: new InMemoryRateLimiter(),
      createStaffAuth: async () => {
        throw new Error('should not be called on invalid payload');
      },
    });

    const badJsonReq = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: '{invalid-json',
      headers: { 'content-type': 'application/json' },
    });
    const badJsonRes = await loginPost(badJsonReq);
    expect(badJsonRes.status).toBe(400);
    const badJsonBody = ApiErrorSchema.parse(await badJsonRes.json());
    expect(badJsonBody.error.code).toBe('VALIDATION_ERROR');

    const badFieldsReq = new NextRequest(
      'http://localhost:3000/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email: 'not-an-email', password: '123' }),
        headers: { 'content-type': 'application/json' },
      }
    );
    const badFieldsRes = await loginPost(badFieldsReq);
    expect(badFieldsRes.status).toBe(400);
    const badFieldsBody = ApiErrorSchema.parse(await badFieldsRes.json());
    expect(badFieldsBody.error.code).toBe('VALIDATION_ERROR');
    expect(badFieldsBody.error.fields?.email).toBeDefined();
    expect(badFieldsBody.error.fields?.password).toBeDefined();
  });

  it('POST /api/auth/login returns 429 RATE_LIMITED when IP exceeds limit', async () => {
    const blockedLimiter: RateLimiterPort = {
      async check() {
        return {
          allowed: false,
          remaining: 0,
          reset_at_epoch_ms: Date.now() + 30_000,
        };
      },
    };
    setAuthRuntimeOverride({ rateLimiter: blockedLimiter });

    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'staff@servisroda.local',
        password: 'password123',
      }),
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '203.0.113.10',
      },
    });

    const res = await loginPost(req);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBeTruthy();
    const parsed = ApiErrorSchema.parse(await res.json());
    expect(parsed.error.code).toBe('RATE_LIMITED');
  });

  it('POST /api/auth/login returns 401/403 on auth failures and 200 StaffSessionDto on success', async () => {
    const validSession: StaffSessionDto = {
      user_id: USER_ID,
      workshop_id: WORKSHOP_ID,
      workshop_name: 'Bengkel Demo',
      role: 'owner',
    };

    const mockAuth: StaffAuthPort = {
      getAuthenticatedStaff: async () => validSession,
      requireAuthenticatedStaff: async () => validSession,
      loginStaff: async ({ email }) => {
        if (email === 'wrong@servisroda.local') {
          throw new AppError('UNAUTHORIZED', 'Bad credentials');
        }
        if (email === 'outsider@servisroda.local') {
          throw new AppError('FORBIDDEN', 'Not a workshop member');
        }
        return validSession;
      },
      logoutStaff: async () => ({ logged_out: true }),
    };

    setAuthRuntimeOverride({
      rateLimiter: new InMemoryRateLimiter(),
      createStaffAuth: async () => mockAuth,
    });

    const unauthRes = await loginPost(
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'wrong@servisroda.local',
          password: 'password123',
        }),
      })
    );
    expect(unauthRes.status).toBe(401);
    expect(ApiErrorSchema.parse(await unauthRes.json()).error.code).toBe(
      'UNAUTHORIZED'
    );

    const forbiddenRes = await loginPost(
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'outsider@servisroda.local',
          password: 'password123',
        }),
      })
    );
    expect(forbiddenRes.status).toBe(403);
    expect(ApiErrorSchema.parse(await forbiddenRes.json()).error.code).toBe(
      'FORBIDDEN'
    );

    const okRes = await loginPost(
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'staff@servisroda.local',
          password: 'password123',
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toContain('no-store');
    const okJson = (await okRes.json()) as { data: unknown };
    expect(StaffSessionDtoSchema.parse(okJson.data)).toEqual(validSession);
  });

  it('POST /api/auth/logout enforces 401 when unauthenticated and returns 200 logged_out=true when authenticated', async () => {
    setAuthRuntimeOverride({
      createStaffAuth: async () => ({
        getAuthenticatedStaff: async () => null,
        requireAuthenticatedStaff: async () => {
          throw new AppError('UNAUTHORIZED', 'Not signed in');
        },
        loginStaff: async () => {
          throw new AppError('UNAUTHORIZED', 'Not signed in');
        },
        logoutStaff: async () => {
          throw new AppError('UNAUTHORIZED', 'Not signed in');
        },
      }),
    });

    const unauthRes = await logoutPost();
    expect(unauthRes.status).toBe(401);
    expect(ApiErrorSchema.parse(await unauthRes.json()).error.code).toBe(
      'UNAUTHORIZED'
    );

    setAuthRuntimeOverride({
      createStaffAuth: async () => ({
        getAuthenticatedStaff: async () => null,
        requireAuthenticatedStaff: async () => {
          throw new AppError('UNAUTHORIZED', 'unused');
        },
        loginStaff: async () => {
          throw new AppError('UNAUTHORIZED', 'unused');
        },
        logoutStaff: async () => ({ logged_out: true }),
      }),
    });

    const okRes = await logoutPost();
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { data: unknown };
    expect(StaffLogoutResponseDtoSchema.parse(okJson.data)).toEqual({
      logged_out: true,
    });
  });
});

describe('SupabaseStaffAuthAdapter behavior (getUser, anti-non-member)', () => {
  it('signs out and throws 403 FORBIDDEN if authenticated user has no active workshop_members row', async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const ssrClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
        signOut,
      },
    };
    const adminClient = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    };

    const adapter = new SupabaseStaffAuthAdapter({
      ssrClient: ssrClient as never,
      adminClient: adminClient as never,
    });

    await expect(
      adapter.loginStaff({
        email: 'outsider@servisroda.local',
        password: 'password123',
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', httpStatus: 403 });
    expect(signOut).toHaveBeenCalledTimes(1);

    await expect(adapter.requireAuthenticatedStaff()).rejects.toMatchObject({
      code: 'FORBIDDEN',
      httpStatus: 403,
    });
  });

  it('throws 401 UNAUTHORIZED when getUser returns null', async () => {
    const ssrClient = {
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
        signOut: vi.fn(),
      },
    };
    const adapter = new SupabaseStaffAuthAdapter({
      ssrClient: ssrClient as never,
      adminClient: {} as never,
    });

    expect(await adapter.getAuthenticatedStaff()).toBeNull();
    await expect(adapter.requireAuthenticatedStaff()).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      httpStatus: 401,
    });
    await expect(adapter.logoutStaff()).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      httpStatus: 401,
    });
  });
});

describe('SupabaseApprovalRpcAdapter & SupabaseTicketRepoAdapter mappings', () => {
  it('maps RPC error codes accurately for createCostApprovalAtomic and decideCostApprovalAtomic', async () => {
    const rpcMock = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'P0404', message: 'SERVISRODA_NOT_FOUND' },
      })
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'P0403', message: 'SERVISRODA_FORBIDDEN' },
      })
      .mockResolvedValueOnce({
        data: null,
        error: {
          code: 'P0409',
          message: 'SERVISRODA_INVALID_STATUS_TRANSITION:SELESAI',
        },
      })
      .mockResolvedValueOnce({
        data: null,
        error: {
          code: 'P0410',
          message: 'SERVISRODA_PENDING_APPROVAL_EXISTS',
        },
      })
      .mockResolvedValueOnce({
        data: null,
        error: {
          code: 'P0411',
          message: 'SERVISRODA_APPROVAL_ALREADY_DECIDED:rejected',
        },
      });

    const adapter = new SupabaseApprovalRpcAdapter({ rpc: rpcMock } as never);

    expect(
      await adapter.createCostApprovalAtomic({
        ticket_id: TICKET_ID,
        workshop_id: WORKSHOP_ID,
        additional_cost_amount: 50000,
        description: 'Ganti kampas',
        actor: 'Andi',
      })
    ).toEqual({ kind: 'not_found' });

    expect(
      await adapter.createCostApprovalAtomic({
        ticket_id: TICKET_ID,
        workshop_id: WORKSHOP_ID,
        additional_cost_amount: 50000,
        description: 'Ganti kampas',
        actor: 'Andi',
      })
    ).toEqual({ kind: 'forbidden' });

    expect(
      await adapter.createCostApprovalAtomic({
        ticket_id: TICKET_ID,
        workshop_id: WORKSHOP_ID,
        additional_cost_amount: 50000,
        description: 'Ganti kampas',
        actor: 'Andi',
      })
    ).toEqual({
      kind: 'invalid_status_transition',
      current_status: 'SELESAI',
    });

    expect(
      await adapter.createCostApprovalAtomic({
        ticket_id: TICKET_ID,
        workshop_id: WORKSHOP_ID,
        additional_cost_amount: 50000,
        description: 'Ganti kampas',
        actor: 'Andi',
      })
    ).toEqual({ kind: 'pending_approval_exists' });

    expect(
      await adapter.decideCostApprovalAtomic({
        tracking_token: 'demo0004000000000000000000000004',
        approval_id: APPROVAL_ID,
        decision: 'approved',
      })
    ).toEqual({
      kind: 'approval_already_decided',
      current_status: 'rejected',
    });
  });

  it('addTicketItem rejects locked statuses with ticket_locked and getPublicTicketByToken omits customer_whatsapp', async () => {
    const ticketSelectChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: TICKET_ID,
          workshop_id: WORKSHOP_ID,
          ticket_status: 'SELESAI',
        },
        error: null,
      }),
    };

    const repoLocked = new SupabaseTicketRepoAdapter({
      from: vi.fn().mockReturnValue(ticketSelectChain),
    } as never);

    const lockedResult = await repoLocked.addTicketItem({
      workshop_id: WORKSHOP_ID,
      ticket_id: TICKET_ID,
      item_name: 'Oli',
      quantity: 1,
      price: 50000,
    });

    expect(lockedResult).toEqual({
      kind: 'ticket_locked',
      current_status: 'SELESAI',
    });

    const selectCalls: string[] = [];
    const mockPublicFrom = vi.fn().mockImplementation((table: string) => {
      if (table === 'service_tickets') {
        return {
          select(cols: string) {
            selectCalls.push(cols);
            return this;
          },
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: TICKET_ID,
              ticket_code: 'SR-20261128-9001',
              queue_date: '2026-11-28',
              queue_number: 1,
              license_plate: 'D 9001 SRD',
              customer_name_initial: 'Pelanggan A.',
              complaint: 'Servis ringan',
              ticket_status: 'ANTRE',
              ready_at: null,
              picked_up_at: null,
              workshops: { name: 'Bengkel Demo', address: 'Jl. Demo 1' },
            },
            error: null,
          }),
        };
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      };
    });

    const repoPublic = new SupabaseTicketRepoAdapter({
      from: mockPublicFrom,
    } as never);
    const publicRecord = await repoPublic.getPublicTicketByToken(
      'demo0001000000000000000000000001'
    );

    expect(publicRecord).not.toBeNull();
    expect(selectCalls[0]).not.toContain('customer_whatsapp');
    expect(Object.keys(publicRecord ?? {})).not.toContain(
      'customer_whatsapp'
    );
  });

  it('maps P0404/P0403 mechanic validation errors in createTicket and escapes SQL LIKE wildcards in listTickets', async () => {
    const rpcMock = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'P0404', message: 'SERVISRODA_MECHANIC_NOT_FOUND' },
      })
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'P0403', message: 'SERVISRODA_MECHANIC_FORBIDDEN' },
      });

    const repoRpc = new SupabaseTicketRepoAdapter({ rpc: rpcMock } as never);
    const baseInput = {
      workshop_id: WORKSHOP_ID,
      mechanic_id: '33333333-3333-4333-8333-333333333399',
      license_plate: 'D 1234 ABC',
      customer_whatsapp: '6281234567890',
      customer_name_initial: 'A.',
      complaint: 'Cek rem depan',
      idempotency_key: null,
      actor_name: USER_ID,
    };

    await expect(repoRpc.createTicket(baseInput)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      httpStatus: 404,
    });
    await expect(repoRpc.createTicket(baseInput)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      httpStatus: 403,
    });

    const ilikeSpy = vi.fn();
    const listChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      ilike: ilikeSpy.mockImplementation(() => listChain),
      order: vi.fn().mockImplementation(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
    };
    const repoList = new SupabaseTicketRepoAdapter({
      from: vi.fn().mockReturnValue(listChain),
    } as never);

    await repoList.listTickets(WORKSHOP_ID, { plate: 'D %100_AB\\' });
    expect(ilikeSpy).toHaveBeenCalledWith(
      'license_plate',
      '%D \\%100\\_AB\\\\%'
    );
  });
});

describe('InMemoryRateLimiter & IP Extraction', () => {
  it('enforces limit within window and resets after expiration', async () => {
    let nowMs = 1_000_000;
    const limiter = new InMemoryRateLimiter(() => nowMs);
    const policy = { namespace: 'auth_login' as const, limit: 2, window_seconds: 60 };

    expect((await limiter.check('10.0.0.1', policy)).allowed).toBe(true);
    expect((await limiter.check('10.0.0.1', policy)).allowed).toBe(true);

    const blocked = await limiter.check('10.0.0.1', policy);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    // Different IP is unaffected
    expect((await limiter.check('10.0.0.2', policy)).allowed).toBe(true);

    // Advance past 60s window
    nowMs += 60_001;
    expect((await limiter.check('10.0.0.1', policy)).allowed).toBe(true);
  });

  it('extracts first IP from x-forwarded-for or falls back to x-real-ip', () => {
    expect(
      extractClientIp(
        new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' })
      )
    ).toBe('203.0.113.5');
    expect(
      extractClientIp(new Headers({ 'x-real-ip': '198.51.100.7' }))
    ).toBe('198.51.100.7');
  });
});

describe('db/runtime createErrorResponse bounds and cross-realm handling', () => {
  it('safely clamps corrupted httpStatus, ignores array fields, and recognizes cross-realm AppError', async () => {
    for (const badStatus of [Number.NaN, 999, 200]) {
      const err = new Error('Bad auth status') as Error & {
        code: string;
        httpStatus: number;
        fields: unknown;
      };
      err.name = 'AppError';
      err.code = 'UNAUTHORIZED';
      err.httpStatus = badStatus;
      err.fields = ['bad-fields'];

      const res = createErrorResponse(err, 'req-db-bounds');
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      const parsed = ApiErrorSchema.parse(await res.json());
      expect(parsed.error.code).toBe('UNAUTHORIZED');
      expect(parsed.error.fields).toBeUndefined();
    }

    const vmErr = runInNewContext(
      "Object.assign(new Error('VM rate limited'), { name: 'AppError', code: 'RATE_LIMITED', httpStatus: 429 })"
    ) as unknown;
    const vmRes = createErrorResponse(vmErr, 'req-db-vm');
    expect(vmRes.status).toBe(429);
    expect(ApiErrorSchema.parse(await vmRes.json()).error.code).toBe(
      'RATE_LIMITED'
    );
  });
});

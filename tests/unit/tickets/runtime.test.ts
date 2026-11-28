import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  getTicketsDeps,
  registerTicketsDeps,
  resetTicketsDeps,
} from '@/server/modules/tickets/runtime';
import { getHealthStatus } from '@/server/modules/tickets/service';

describe('tickets/runtime', () => {
  afterEach(() => {
    resetTicketsDeps();
  });

  it('provides safe fallback deps when unregistered and reports degraded health', async () => {
    resetTicketsDeps();
    const deps = getTicketsDeps();

    const health = await getHealthStatus(deps);
    expect(health.status).toBe('degraded');
    expect(health.database).toBe('disconnected');

    await expect(deps.staffAuth.getAuthenticatedStaff()).resolves.toBeNull();
    await expect(deps.staffAuth.requireAuthenticatedStaff()).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
      httpStatus: 500,
    });
  });

  it('enforces fallback rate limiter window per client key & namespace', async () => {
    resetTicketsDeps();
    const deps = getTicketsDeps();
    const policy = { namespace: 'public_track' as const, limit: 2, window_seconds: 60 };

    const r1 = await deps.rateLimiter.check('198.51.100.10', policy);
    const r2 = await deps.rateLimiter.check('198.51.100.10', policy);
    const r3 = await deps.rateLimiter.check('198.51.100.10', policy);
    const otherIp = await deps.rateLimiter.check('198.51.100.11', policy);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(otherIp.allowed).toBe(true);
  });

  it('registers and resets custom dependencies cleanly', async () => {
    const customCheck = vi.fn(async () => ({ database: 'connected' as const }));
    const fallback = getTicketsDeps();
    registerTicketsDeps({
      ...fallback,
      ticketRepo: {
        ...fallback.ticketRepo,
        checkHealth: customCheck,
      },
    });

    const health = await getHealthStatus(getTicketsDeps());
    expect(health.status).toBe('ok');
    expect(customCheck).toHaveBeenCalledTimes(1);

    resetTicketsDeps();
    const afterReset = await getHealthStatus(getTicketsDeps());
    expect(afterReset.status).toBe('degraded');
  });
});

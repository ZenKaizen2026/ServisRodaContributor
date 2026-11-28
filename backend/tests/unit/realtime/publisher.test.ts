import { describe, expect, it, vi } from 'vitest';
import type { BroadcastEvent } from '@/contracts';

vi.mock('server-only', () => ({}));

import {
  createRealtimePublisher,
  redactPii,
  type RealtimeBroadcastTransport,
  type RealtimeLogger,
} from '@/server/modules/realtime';

const validTicketUpdatedEvent: BroadcastEvent = {
  topic: 'ticket:9f84a2c0e71b4d1289ab0123cd45ef67',
  event: 'ticket.updated',
  payload: {
    ticket_id: '8e1f7c22-1111-4111-8111-111111111111',
    ticket_code: 'SR-20261127-0005',
    ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
    updated_at: '2026-11-27T10:40:00.000Z',
  },
};

const validWorkshopApprovalEvent: BroadcastEvent = {
  topic: 'workshop:11a8f0c2-2222-4222-8222-222222222222',
  event: 'approval.decided',
  payload: {
    workshop_id: '11a8f0c2-2222-4222-8222-222222222222',
    ticket_id: '8e1f7c22-1111-4111-8111-111111111111',
    ticket_code: 'SR-20261127-0005',
    approval_id: '3c9a11d0-3333-4333-8333-333333333333',
    approval_status: 'approved',
    ticket_status: 'DIKERJAKAN',
    customer_decided_at: '2026-11-27T10:45:10.000Z',
  },
};

describe('createRealtimePublisher', () => {
  it('validates and publishes clean ticket and workshop events through transport', async () => {
    const sentEvents: BroadcastEvent[] = [];
    const transport: RealtimeBroadcastTransport = {
      async send(event) {
        sentEvents.push(event);
        return { ok: true };
      },
    };
    const logger: RealtimeLogger = {
      error: vi.fn(),
    };

    const publisher = createRealtimePublisher({ transport, logger });

    const r1 = await publisher.publish(validTicketUpdatedEvent);
    const r2 = await publisher.publish(validWorkshopApprovalEvent);

    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    expect(sentEvents).toHaveLength(2);
    expect(sentEvents[0]).toEqual(validTicketUpdatedEvent);
    expect(sentEvents[1]).toEqual(validWorkshopApprovalEvent);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('structurally rejects payloads containing customer_whatsapp or extra PII fields via BroadcastEventSchema', async () => {
    const transport: RealtimeBroadcastTransport = {
      send: vi.fn().mockResolvedValue({ ok: true }),
    };
    const publisher = createRealtimePublisher({ transport });

    const eventWithPii = {
      ...validTicketUpdatedEvent,
      payload: {
        ...validTicketUpdatedEvent.payload,
        customer_whatsapp: '6281234567890',
      },
    } as unknown as BroadcastEvent;

    await expect(publisher.publish(eventWithPii)).rejects.toThrow();
    expect(transport.send).not.toHaveBeenCalled();

    const eventWithWrongTopic = {
      ...validTicketUpdatedEvent,
      topic: 'public:broadcast',
    } as unknown as BroadcastEvent;

    await expect(publisher.publish(eventWithWrongTopic)).rejects.toThrow();
    expect(transport.send).not.toHaveBeenCalled();
  });

  it('catches transport rejections and logs errors without PII so DB transactions never roll back', async () => {
    const transport: RealtimeBroadcastTransport = {
      async send() {
        throw new Error('ECONNRESET while reaching 6281234567890 realtime');
      },
    };
    const logged: Array<{ message: string; meta: Record<string, unknown> }> = [];
    const logger: RealtimeLogger = {
      error(message, meta) {
        logged.push({ message, meta });
      },
    };

    const publisher = createRealtimePublisher({ transport, logger });
    const result = await publisher.publish(validTicketUpdatedEvent);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error_message).not.toContain('6281234567890');
    }
    expect(logged).toHaveLength(1);
    const serializedLog = JSON.stringify(logged[0]);
    expect(serializedLog).not.toContain('6281234567890');
    expect(serializedLog).toContain('ticket.updated');
  });

  it('returns non-blocking failure when transport reports { ok: false }', async () => {
    const transport: RealtimeBroadcastTransport = {
      async send() {
        return { ok: false, error_message: 'HTTP 503 Service Unavailable' };
      },
    };
    const logger: RealtimeLogger = {
      error: vi.fn(),
    };

    const publisher = createRealtimePublisher({ transport, logger });
    const result = await publisher.publish(validWorkshopApprovalEvent);

    expect(result).toEqual({
      ok: false,
      error_message: 'HTTP 503 Service Unavailable',
    });
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('uses { config: { private: true } } and channel.httpSend in default Supabase transport', async () => {
    const httpSend = vi.fn().mockResolvedValue({ success: true });
    const removeChannel = vi.fn().mockResolvedValue('ok');
    const channelFn = vi.fn().mockReturnValue({ httpSend });

    const publisher = createRealtimePublisher({
      supabaseUrl: 'http://127.0.0.1:54321',
      supabaseSecretKey: 'sb_secret_test_only',
      createSupabaseClient: () =>
        ({
          channel: channelFn,
          removeChannel,
        }) as never,
    });

    const result = await publisher.publish(validTicketUpdatedEvent);

    expect(result).toEqual({ ok: true });
    expect(channelFn).toHaveBeenCalledWith(validTicketUpdatedEvent.topic, {
      config: { private: true },
    });
    expect(httpSend).toHaveBeenCalledWith(
      validTicketUpdatedEvent.event,
      validTicketUpdatedEvent.payload
    );
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });

  it('returns non-blocking failure when Supabase env vars are missing without throwing', async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    try {
      const logger: RealtimeLogger = { error: vi.fn() };
      const publisher = createRealtimePublisher({ logger });
      const result = await publisher.publish(validTicketUpdatedEvent);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error_message).toContain('Missing Supabase Realtime');
      }
      expect(logger.error).toHaveBeenCalledTimes(1);
    } finally {
      if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevKey !== undefined) process.env.SUPABASE_SECRET_KEY = prevKey;
    }
  });

  it('redacts formatted Indonesian phone numbers without corrupting UUIDs or ticket codes', () => {
    const raw =
      'Failed for +62 812-3456-7890, 0812-3456-7890, (+62) 812.3456.7890, (0812) 3456 7890 on SR-20261127-0005 / workshop:11a8f0c2-2222-4222-8222-222222222222 (HTTP 503)';
    const sanitized = redactPii(raw);

    expect(sanitized).not.toContain('812');
    expect(sanitized).not.toContain('3456');
    expect(sanitized).not.toContain('7890');
    expect(sanitized).toContain('[REDACTED_PHONE]');
    expect(sanitized).toContain('SR-20261127-0005');
    expect(sanitized).toContain('workshop:11a8f0c2-2222-4222-8222-222222222222');
    expect(sanitized).toContain('HTTP 503');
  });
});

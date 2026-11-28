import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  BroadcastEventSchema,
  type BroadcastEvent,
  type RealtimePublishResult,
  type RealtimePublisherPort,
} from '@/contracts';

export interface RealtimeBroadcastTransport {
  send(event: BroadcastEvent): Promise<RealtimePublishResult>;
}

export interface RealtimeLogger {
  error(
    message: string,
    meta: {
      topic: string;
      event: BroadcastEvent['event'];
      error_message: string;
    }
  ): void;
}

export interface CreateRealtimePublisherOptions {
  transport?: RealtimeBroadcastTransport;
  logger?: RealtimeLogger;
  supabaseUrl?: string;
  supabaseSecretKey?: string;
  createSupabaseClient?: (
    url: string,
    secretKey: string
  ) => Pick<SupabaseClient, 'channel' | 'removeChannel'>;
}

const PHONE_LIKE_RE =
  /(?<![0-9A-Za-z])(?:\(?\+?62\)?[\s.-]?|\(?0)8(?:\)?[\s.-]?\d){7,13}\b/g;

export function redactPii(text: string): string {
  return text.replace(PHONE_LIKE_RE, '[REDACTED_PHONE]');
}

const defaultLogger: RealtimeLogger = {
  error(message, meta) {
    console.error(
      JSON.stringify({
        level: 'error',
        module: 'realtime.publisher',
        message,
        topic: meta.topic,
        event: meta.event,
        error_message: redactPii(meta.error_message),
      })
    );
  },
};

function defaultCreateSupabaseClient(
  url: string,
  secretKey: string
): Pick<SupabaseClient, 'channel' | 'removeChannel'> {
  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function createSupabaseRealtimeTransport(
  options: CreateRealtimePublisherOptions
): RealtimeBroadcastTransport {
  let cachedClient: Pick<SupabaseClient, 'channel' | 'removeChannel'> | null =
    null;

  return {
    async send(event: BroadcastEvent): Promise<RealtimePublishResult> {
      const supabaseUrl =
        options.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseSecretKey =
        options.supabaseSecretKey ?? process.env.SUPABASE_SECRET_KEY;

      if (!supabaseUrl || !supabaseSecretKey) {
        return {
          ok: false,
          error_message: 'Missing Supabase Realtime server configuration',
        };
      }

      if (!cachedClient) {
        const clientFactory =
          options.createSupabaseClient ?? defaultCreateSupabaseClient;
        cachedClient = clientFactory(supabaseUrl, supabaseSecretKey);
      }

      const channel = cachedClient.channel(event.topic, {
        config: { private: true },
      });

      try {
        const result = await channel.httpSend(event.event, event.payload);
        if (!result.success) {
          return {
            ok: false,
            error_message: redactPii(
              `Realtime broadcast failed (${result.status}): ${result.error}`
            ),
          };
        }
        return { ok: true };
      } finally {
        await cachedClient.removeChannel(channel);
      }
    },
  };
}

/**
 * Private Receive-Only Broadcast publisher (`RealtimePublisherPort`).
 * Validates every outgoing payload with `BroadcastEventSchema.parse()` to guarantee zero PII,
 * and catches/logs transport errors without PII so committed DB transactions never roll back.
 */
export function createRealtimePublisher(
  options: CreateRealtimePublisherOptions = {}
): RealtimePublisherPort {
  const transport =
    options.transport ?? createSupabaseRealtimeTransport(options);
  const logger = options.logger ?? defaultLogger;

  return {
    async publish(event: BroadcastEvent): Promise<RealtimePublishResult> {
      // Structural zero-PII enforcement before any network I/O.
      const validatedEvent = BroadcastEventSchema.parse(event);

      try {
        const result = await transport.send(validatedEvent);
        if (!result.ok) {
          const sanitizedError = redactPii(result.error_message);
          logger.error('Realtime broadcast delivery failed', {
            topic: validatedEvent.topic,
            event: validatedEvent.event,
            error_message: sanitizedError,
          });
          return { ok: false, error_message: sanitizedError };
        }
        return result;
      } catch (err) {
        const rawMessage =
          err instanceof Error ? err.message : 'Unknown realtime broadcast error';
        const sanitizedError = redactPii(rawMessage);
        logger.error('Realtime broadcast threw exception', {
          topic: validatedEvent.topic,
          event: validatedEvent.event,
          error_message: sanitizedError,
        });
        return {
          ok: false,
          error_message: sanitizedError,
        };
      }
    },
  };
}

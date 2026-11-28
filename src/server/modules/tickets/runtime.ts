import 'server-only';
import {
  AppError,
  type RateLimiterPort,
  type RateLimitPolicy,
  type RateLimitResult,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type TicketRepoPort,
  type WaLinkBuilderPort,
} from '@/contracts';
import type { TicketsServiceDeps } from './service';

export type TicketsModuleDeps = TicketsServiceDeps;

class InMemoryRateLimiter implements RateLimiterPort {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  public async check(
    clientKey: string,
    policy: RateLimitPolicy
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const bucketKey = `${policy.namespace}:${clientKey}`;
    const windowMs = policy.window_seconds * 1000;
    const existing = this.buckets.get(bucketKey);

    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      this.buckets.set(bucketKey, { count: 1, resetAt });
      return {
        allowed: true,
        remaining: Math.max(0, policy.limit - 1),
        reset_at_epoch_ms: resetAt,
      };
    }

    if (existing.count >= policy.limit) {
      return {
        allowed: false,
        remaining: 0,
        reset_at_epoch_ms: existing.resetAt,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, policy.limit - existing.count),
      reset_at_epoch_ms: existing.resetAt,
    };
  }
}

const unconfiguredStaffAuth: StaffAuthPort = {
  async getAuthenticatedStaff() {
    return null;
  },
  async requireAuthenticatedStaff() {
    throw new AppError(
      'INTERNAL_ERROR',
      'StaffAuthPort belum di-wire pada runtime tickets.'
    );
  },
  async loginStaff() {
    throw new AppError(
      'INTERNAL_ERROR',
      'StaffAuthPort belum di-wire pada runtime tickets.'
    );
  },
  async logoutStaff() {
    throw new AppError(
      'INTERNAL_ERROR',
      'StaffAuthPort belum di-wire pada runtime tickets.'
    );
  },
};

const unconfiguredTicketRepo: TicketRepoPort = {
  async checkHealth() {
    return { database: 'disconnected' as const };
  },
  async findTicketByIdempotencyKey() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
  async createTicket() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
  async listTickets() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
  async getTicketDetailById() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
  async updateTicketStatus() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
  async addTicketItem() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
  async getPublicTicketByToken() {
    throw new AppError(
      'INTERNAL_ERROR',
      'TicketRepoPort belum di-wire pada runtime tickets.'
    );
  },
};

const fallbackWaLinkBuilder: WaLinkBuilderPort = {
  normalizePhoneE164(rawPhone: string): string {
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.startsWith('0')) {
      return `62${digits.slice(1)}`;
    }
    if (digits.startsWith('8')) {
      return `62${digits}`;
    }
    return digits;
  },
  buildWaLink(input): string {
    const phone = fallbackWaLinkBuilder.normalizePhoneE164(
      input.customer_whatsapp
    );
    const text = `ServisRoda [${input.ticket_code}] Antrean #${input.queue_number} (${input.ticket_code}): ${input.tracking_url}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  },
};

const fallbackRealtimePublisher: RealtimePublisherPort = {
  async publish() {
    return {
      ok: false as const,
      error_message: 'RealtimePublisherPort belum di-wire pada runtime tickets.',
    };
  },
};

const defaultRateLimiter = new InMemoryRateLimiter();

const TICKETS_DEPS_KEY = Symbol.for('servisroda.tickets.deps');

interface GlobalTicketsStore {
  [TICKETS_DEPS_KEY]?: TicketsModuleDeps | null;
}

function getTicketsStore(): GlobalTicketsStore {
  return globalThis as GlobalTicketsStore;
}

export function registerTicketsDeps(deps: TicketsModuleDeps): void {
  getTicketsStore()[TICKETS_DEPS_KEY] = deps;
}

export function getTicketsDeps(): TicketsModuleDeps {
  const registeredDeps = getTicketsStore()[TICKETS_DEPS_KEY] ?? null;
  if (registeredDeps !== null) {
    return registeredDeps;
  }

  return {
    staffAuth: unconfiguredStaffAuth,
    ticketRepo: unconfiguredTicketRepo,
    waLinkBuilder: fallbackWaLinkBuilder,
    realtimePublisher: fallbackRealtimePublisher,
    rateLimiter: defaultRateLimiter,
    appBaseUrl:
      process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000',
  };
}

export function resetTicketsDeps(): void {
  getTicketsStore()[TICKETS_DEPS_KEY] = null;
}

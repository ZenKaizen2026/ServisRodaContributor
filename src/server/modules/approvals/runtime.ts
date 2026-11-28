import {
  AppError,
  type ApprovalRpcPort,
  type RateLimitPolicy,
  type RateLimitResult,
  type RateLimiterPort,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type WaLinkBuilderPort,
} from '@/contracts';

export interface ApprovalsDeps {
  staffAuth: StaffAuthPort;
  approvalRpc: ApprovalRpcPort;
  waLinkBuilder: WaLinkBuilderPort;
  realtimePublisher: RealtimePublisherPort;
  rateLimiter: RateLimiterPort;
  appBaseUrl?: string;
}

export interface RegisterApprovalsDepsInput {
  staffAuth: StaffAuthPort;
  approvalRpc: ApprovalRpcPort;
  waLinkBuilder: WaLinkBuilderPort;
  realtimePublisher: RealtimePublisherPort;
  rateLimiter?: RateLimiterPort;
  appBaseUrl?: string;
}

interface RateLimitBucket {
  count: number;
  resetAtEpochMs: number;
}

/**
 * Genuine sliding/fixed-window in-memory per-IP rate limiter used when no
 * external RateLimiterPort adapter is provided by the composition container.
 */
export function createInMemoryRateLimiter(): RateLimiterPort {
  const buckets = new Map<string, RateLimitBucket>();

  return {
    async check(
      clientKey: string,
      policy: RateLimitPolicy
    ): Promise<RateLimitResult> {
      const now = Date.now();
      const windowMs = policy.window_seconds * 1000;
      const bucketKey = `${policy.namespace}:${clientKey}`;
      const existing = buckets.get(bucketKey);

      if (!existing || now >= existing.resetAtEpochMs) {
        const resetAtEpochMs = now + windowMs;
        buckets.set(bucketKey, { count: 1, resetAtEpochMs });
        return {
          allowed: true,
          remaining: Math.max(0, policy.limit - 1),
          reset_at_epoch_ms: resetAtEpochMs,
        };
      }

      if (existing.count >= policy.limit) {
        return {
          allowed: false,
          remaining: 0,
          reset_at_epoch_ms: existing.resetAtEpochMs,
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, policy.limit - existing.count),
        reset_at_epoch_ms: existing.resetAtEpochMs,
      };
    },
  };
}

const APPROVALS_DEPS_KEY = Symbol.for('servisroda.approvals.deps');

interface GlobalApprovalsStore {
  [APPROVALS_DEPS_KEY]?: ApprovalsDeps | null;
}

function getApprovalsStore(): GlobalApprovalsStore {
  return globalThis as GlobalApprovalsStore;
}

export function registerApprovalsDeps(input: RegisterApprovalsDepsInput): void {
  getApprovalsStore()[APPROVALS_DEPS_KEY] = {
    staffAuth: input.staffAuth,
    approvalRpc: input.approvalRpc,
    waLinkBuilder: input.waLinkBuilder,
    realtimePublisher: input.realtimePublisher,
    rateLimiter: input.rateLimiter ?? createInMemoryRateLimiter(),
    ...(input.appBaseUrl !== undefined
      ? { appBaseUrl: input.appBaseUrl }
      : {}),
  };
}

export function getApprovalsDeps(): ApprovalsDeps {
  const registeredDeps = getApprovalsStore()[APPROVALS_DEPS_KEY] ?? null;
  if (!registeredDeps) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Konfigurasi dependensi modul approvals belum terdaftar'
    );
  }
  return registeredDeps;
}

export function resetApprovalsDeps(): void {
  getApprovalsStore()[APPROVALS_DEPS_KEY] = null;
}

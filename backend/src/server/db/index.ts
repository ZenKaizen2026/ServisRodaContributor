import 'server-only';

import type {
  ApprovalRpcPort,
  RateLimiterPort,
  StaffAuthPort,
  TicketRepoPort,
} from '@/contracts';
import { SupabaseApprovalRpcAdapter } from './approval-rpc-adapter';
import { SupabaseStaffAuthAdapter } from './auth-adapter';
import {
  createSupabaseAdminClient,
  createSupabaseProxyClient,
  createSupabaseSsrClient,
} from './client';
import {
  AUTH_LOGIN_RATE_LIMIT_POLICY,
  InMemoryRateLimiter,
  extractClientIp,
} from './rate-limiter';
import { SupabaseTicketRepoAdapter } from './ticket-repo-adapter';

const sharedRateLimiter = new InMemoryRateLimiter();

export async function createStaffAuthPort(
  responseHeaders?: Headers
): Promise<StaffAuthPort> {
  const ssrClient = await createSupabaseSsrClient(responseHeaders);
  const adminClient = createSupabaseAdminClient();
  return new SupabaseStaffAuthAdapter({ ssrClient, adminClient });
}

export function createTicketRepoPort(): TicketRepoPort {
  return new SupabaseTicketRepoAdapter(createSupabaseAdminClient());
}

export function createApprovalRpcPort(): ApprovalRpcPort {
  return new SupabaseApprovalRpcAdapter(createSupabaseAdminClient());
}

export function getRateLimiterPort(): RateLimiterPort {
  return sharedRateLimiter;
}

export {
  AUTH_LOGIN_RATE_LIMIT_POLICY,
  InMemoryRateLimiter,
  SupabaseApprovalRpcAdapter,
  SupabaseStaffAuthAdapter,
  SupabaseTicketRepoAdapter,
  createSupabaseAdminClient,
  createSupabaseProxyClient,
  createSupabaseSsrClient,
  extractClientIp,
};

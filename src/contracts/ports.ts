// Contract Version: 1.0.0 (Fase 1 Baseline — Pending Gate 1 Approval)
// Sole Maintainer: arsitek (docs/.agents/arsitek.md)
// Pure TypeScript Port Interfaces (5+1 Ports) for zero-collision parallel compilation.
// Zero imports from src/server/* or @supabase/*.

import type {
  ApprovalDecision,
  ApprovalDto,
  PublicApprovalDto,
} from './approval';
import type {
  StaffLoginRequest,
  StaffLogoutResponseDto,
  StaffSessionDto,
} from './auth';
import type { BroadcastEvent } from './realtime';
import type {
  ListTicketsQuery,
  PublicTicketItemDto,
  PublicTimelineEntryDto,
  StatusLogDto,
  TicketItemDto,
  TicketStatus,
} from './ticket';

/**
 * 1. StaffAuthPort — Server-verified staff session via @supabase/ssr (getUser()/getClaims()).
 */
export interface StaffAuthPort {
  getAuthenticatedStaff(): Promise<StaffSessionDto | null>;
  requireAuthenticatedStaff(): Promise<StaffSessionDto>;
  loginStaff(input: StaffLoginRequest): Promise<StaffSessionDto>;
  logoutStaff(): Promise<StaffLogoutResponseDto>;
}

/**
 * Repository record shapes used across TicketRepoPort boundaries.
 */
export interface TicketRecord {
  id: string;
  workshop_id: string;
  workshop_name: string;
  workshop_address: string | null;
  mechanic_id: string | null;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  license_plate: string;
  customer_whatsapp: string;
  customer_name_initial: string | null;
  complaint: string;
  ticket_status: TicketStatus;
  tracking_token: string;
  has_pending_approval: boolean;
  ready_at: string | null;
  picked_up_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TicketDetailRecord extends TicketRecord {
  items: TicketItemDto[];
  approvals: ApprovalDto[];
  timeline: StatusLogDto[];
}

export interface PublicTicketSourceRecord {
  workshop_name: string;
  workshop_address: string | null;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  license_plate: string;
  customer_name_initial: string | null;
  complaint: string;
  ticket_status: TicketStatus;
  ready_at: string | null;
  picked_up_at: string | null;
  items: PublicTicketItemDto[];
  active_approval: PublicApprovalDto | null;
  timeline: PublicTimelineEntryDto[];
}

export interface CreateTicketRepoInput {
  workshop_id: string;
  mechanic_id: string | null;
  license_plate: string;
  customer_whatsapp: string;
  customer_name_initial: string | null;
  complaint: string;
  idempotency_key: string | null;
  actor_name: string;
}

export type CreateTicketRepoResult =
  | { kind: 'created'; ticket: TicketRecord }
  | { kind: 'idempotency_hit'; ticket: TicketRecord }
  | { kind: 'idempotency_conflict'; existing_license_plate: string };

export type GetTicketDetailRepoResult =
  | { kind: 'found'; ticket: TicketDetailRecord }
  | { kind: 'forbidden' }
  | { kind: 'not_found' };

export interface UpdateTicketStatusRepoInput {
  workshop_id: string;
  ticket_id: string;
  expected_current_status?: TicketStatus;
  next_status: TicketStatus;
  note?: string;
  actor_name: string;
}

export type UpdateTicketStatusRepoResult =
  | { kind: 'updated'; ticket: TicketRecord }
  | { kind: 'stale_state'; current_status: TicketStatus }
  | { kind: 'pending_approval_unresolved' }
  | { kind: 'invalid_transition'; current_status: TicketStatus }
  | { kind: 'forbidden' }
  | { kind: 'not_found' };

export interface AddTicketItemRepoInput {
  workshop_id: string;
  ticket_id: string;
  item_name: string;
  quantity: number;
  price: number;
}

export type AddTicketItemRepoResult =
  | { kind: 'created'; item: TicketItemDto }
  | { kind: 'ticket_locked'; current_status: TicketStatus }
  | { kind: 'forbidden' }
  | { kind: 'not_found' };

/**
 * 2. TicketRepoPort — Database persistence seam for Core Ticket API & Public Tracker.
 */
export interface TicketRepoPort {
  checkHealth(): Promise<{ database: 'connected' | 'disconnected' }>;
  findTicketByIdempotencyKey(
    workshopId: string,
    idempotencyKey: string
  ): Promise<TicketRecord | null>;
  createTicket(input: CreateTicketRepoInput): Promise<CreateTicketRepoResult>;
  listTickets(
    workshopId: string,
    filters: ListTicketsQuery
  ): Promise<TicketRecord[]>;
  getTicketDetailById(
    workshopId: string,
    ticketId: string
  ): Promise<GetTicketDetailRepoResult>;
  updateTicketStatus(
    input: UpdateTicketStatusRepoInput
  ): Promise<UpdateTicketStatusRepoResult>;
  addTicketItem(input: AddTicketItemRepoInput): Promise<AddTicketItemRepoResult>;
  getPublicTicketByToken(
    trackingToken: string
  ): Promise<PublicTicketSourceRecord | null>;
}

/**
 * 3. ApprovalRpcPort — ACID PostgreSQL RPC boundary (private.* SECURITY DEFINER).
 */
export interface CreateCostApprovalAtomicInput {
  ticket_id: string;
  workshop_id: string;
  additional_cost_amount: number;
  description: string;
  actor: string;
}

export interface CreateCostApprovalAtomicSuccess {
  kind: 'created';
  approval: ApprovalDto;
  ticket_status: 'MENUNGGU_APPROVAL_BIAYA';
  workshop_id: string;
  tracking_token: string;
  customer_whatsapp: string;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  license_plate: string;
  workshop_name: string;
  workshop_address: string | null;
  updated_at: string;
}

export type CreateCostApprovalAtomicResult =
  | CreateCostApprovalAtomicSuccess
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | { kind: 'invalid_status_transition'; current_status: TicketStatus }
  | { kind: 'pending_approval_exists' };

export interface DecideCostApprovalAtomicInput {
  tracking_token: string;
  approval_id: string;
  decision: ApprovalDecision;
}

export interface DecideCostApprovalAtomicSuccess {
  kind: 'decided';
  approval_id: string;
  approval_status: ApprovalDecision;
  customer_decided_at: string;
  ticket_status: 'DIKERJAKAN';
  workshop_id: string;
  ticket_id: string;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  tracking_token: string;
  updated_at: string;
}

export type DecideCostApprovalAtomicResult =
  | DecideCostApprovalAtomicSuccess
  | { kind: 'not_found' }
  | { kind: 'approval_already_decided'; current_status: ApprovalDecision };

export interface ApprovalRpcPort {
  createCostApprovalAtomic(
    input: CreateCostApprovalAtomicInput
  ): Promise<CreateCostApprovalAtomicResult>;
  decideCostApprovalAtomic(
    input: DecideCostApprovalAtomicInput
  ): Promise<DecideCostApprovalAtomicResult>;
}

/**
 * 4. WaLinkBuilderPort — Pure Indonesian E.164 normalization & https://wa.me/... builder.
 */
export interface BuildWaLinkInput {
  customer_whatsapp: string;
  condition: TicketStatus;
  ticket_code: string;
  queue_number: number;
  license_plate: string;
  workshop_name: string;
  workshop_address?: string | null;
  tracking_url: string;
  additional_cost_amount?: number;
  additional_cost_description?: string;
}

export interface WaLinkBuilderPort {
  normalizePhoneE164(rawPhone: string): string;
  buildWaLink(input: BuildWaLinkInput): string;
}

/**
 * 5. RealtimePublisherPort — Server-only Private Receive-Only Broadcast publisher.
 */
export type RealtimePublishResult =
  | { ok: true }
  | { ok: false; error_message: string };

export interface RealtimePublisherPort {
  publish(event: BroadcastEvent): Promise<RealtimePublishResult>;
}

/**
 * 6 (+1). RateLimiterPort — Shared per-IP rate limiting seam for public & auth endpoints.
 */
export type RateLimitNamespace =
  | 'auth_login'
  | 'public_track'
  | 'public_approval';

export interface RateLimitPolicy {
  namespace: RateLimitNamespace;
  limit: number;
  window_seconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  reset_at_epoch_ms: number;
}

export interface RateLimiterPort {
  check(clientKey: string, policy: RateLimitPolicy): Promise<RateLimitResult>;
}

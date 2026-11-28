import { z } from 'zod';
import {
  AppError,
  CreateApprovalRequestSchema,
  CreateApprovalResponseDtoSchema,
  DecideApprovalRequestSchema,
  DecideApprovalResponseDtoSchema,
  TrackingTokenSchema,
  UuidSchema,
  buildTicketChannelTopic,
  buildWorkshopChannelTopic,
  type BroadcastEvent,
  type CreateApprovalResponseDto,
  type DecideApprovalResponseDto,
  type RateLimitPolicy,
  type RealtimePublisherPort,
} from '@/contracts';
import type { ApprovalsDeps } from './runtime';

const PUBLIC_APPROVAL_RATE_LIMIT: RateLimitPolicy = {
  namespace: 'public_approval',
  limit: 20,
  window_seconds: 60,
};

function zodIssuesToFields(error: z.ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    const existing = fields[key];
    if (existing) {
      existing.push(issue.message);
    } else {
      fields[key] = [issue.message];
    }
  }
  return fields;
}

const PHONE_LIKE_RE =
  /(?<![0-9A-Za-z])(?:\(?\+?62\)?[\s.-]?|\(?0)8(?:\)?[\s.-]?\d){7,13}\b/g;

export function redactPii(text: string): string {
  return text.replace(PHONE_LIKE_RE, '[REDACTED_PHONE]');
}

function resolveAppBaseUrl(depsBaseUrl?: string, requestBaseUrl?: string): string {
  const raw =
    depsBaseUrl?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    requestBaseUrl?.trim() ||
    'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

async function publishSafely(
  publisher: RealtimePublisherPort,
  events: BroadcastEvent[]
): Promise<void> {
  await Promise.allSettled(
    events.map(async (event) => {
      try {
        await publisher.publish(event);
      } catch (err) {
        const rawMessage =
          err instanceof Error ? err.message : 'Unknown broadcast failure';
        const errorMessage = redactPii(rawMessage);
        console.error(
          JSON.stringify({
            level: 'error',
            module: 'approvals.service',
            message: 'Non-blocking realtime publish error',
            topic: event.topic,
            event: event.event,
            error_message: errorMessage,
          })
        );
      }
    })
  );
}

export interface CreateCostApprovalInput {
  ticketId: string;
  body: unknown;
  appBaseUrl?: string;
}

export async function createCostApproval(
  deps: ApprovalsDeps,
  input: CreateCostApprovalInput
): Promise<CreateApprovalResponseDto> {
  const staff = await deps.staffAuth.requireAuthenticatedStaff();

  const parsedTicketId = UuidSchema.safeParse(input.ticketId);
  const parsedBody = CreateApprovalRequestSchema.safeParse(input.body);

  if (!parsedTicketId.success || !parsedBody.success) {
    const fields: Record<string, string[]> = {};
    if (!parsedTicketId.success) {
      fields.id = ['ID tiket servis harus berupa UUID yang valid'];
    }
    if (!parsedBody.success) {
      Object.assign(fields, zodIssuesToFields(parsedBody.error));
    }
    throw new AppError(
      'VALIDATION_ERROR',
      'Data pengajuan persetujuan biaya tidak valid',
      fields
    );
  }

  const rpcResult = await deps.approvalRpc.createCostApprovalAtomic({
    ticket_id: parsedTicketId.data,
    workshop_id: staff.workshop_id,
    additional_cost_amount: parsedBody.data.additional_cost_amount,
    description: parsedBody.data.description,
    actor: staff.user_id,
  });

  switch (rpcResult.kind) {
    case 'not_found':
      throw new AppError('NOT_FOUND', 'Tiket servis tidak ditemukan');
    case 'forbidden':
      throw new AppError(
        'FORBIDDEN',
        'Anda tidak memiliki akses untuk mengajukan biaya pada tiket bengkel ini'
      );
    case 'invalid_status_transition':
      throw new AppError(
        'INVALID_STATUS_TRANSITION',
        `Tiket berstatus ${rpcResult.current_status}; pengajuan biaya hanya diizinkan saat status DIKERJAKAN`
      );
    case 'pending_approval_exists':
      throw new AppError(
        'PENDING_APPROVAL_EXISTS',
        'Masih terdapat pengajuan biaya berstatus pending pada tiket ini'
      );
    case 'created':
      break;
  }

  const baseUrl = resolveAppBaseUrl(deps.appBaseUrl, input.appBaseUrl);
  const approvalUrl = `${baseUrl}/track/${rpcResult.tracking_token}#approval`;

  const waLink = deps.waLinkBuilder.buildWaLink({
    customer_whatsapp: rpcResult.customer_whatsapp,
    condition: 'MENUNGGU_APPROVAL_BIAYA',
    ticket_code: rpcResult.ticket_code,
    queue_number: rpcResult.queue_number,
    license_plate: rpcResult.license_plate,
    workshop_name: rpcResult.workshop_name,
    workshop_address: rpcResult.workshop_address,
    tracking_url: approvalUrl,
    additional_cost_amount: rpcResult.approval.additional_cost_amount,
    additional_cost_description: rpcResult.approval.description,
  });

  await publishSafely(deps.realtimePublisher, [
    {
      topic: buildTicketChannelTopic(rpcResult.tracking_token),
      event: 'ticket.updated',
      payload: {
        ticket_id: rpcResult.approval.service_ticket_id,
        ticket_code: rpcResult.ticket_code,
        ticket_status: rpcResult.ticket_status,
        updated_at: rpcResult.updated_at,
      },
    },
    {
      topic: buildWorkshopChannelTopic(rpcResult.workshop_id),
      event: 'queue.changed',
      payload: {
        workshop_id: rpcResult.workshop_id,
        ticket_id: rpcResult.approval.service_ticket_id,
        ticket_status: rpcResult.ticket_status,
        queue_date: rpcResult.queue_date,
        updated_at: rpcResult.updated_at,
      },
    },
  ]);

  return CreateApprovalResponseDtoSchema.parse({
    approval: rpcResult.approval,
    ticket_status: rpcResult.ticket_status,
    approval_url: approvalUrl,
    wa_link: waLink,
  });
}

export interface DecideCostApprovalInput {
  trackingToken: string;
  approvalId: string;
  body: unknown;
  clientIp: string;
}

/**
 * Records an explicit customer approval/rejection decision atomically.
 * Enforces Anti-Silent Approval: no timeout or fallback ever auto-approves a pending request.
 */
export async function decideCostApproval(
  deps: ApprovalsDeps,
  input: DecideCostApprovalInput
): Promise<DecideApprovalResponseDto> {
  const rateLimit = await deps.rateLimiter.check(
    input.clientIp,
    PUBLIC_APPROVAL_RATE_LIMIT
  );
  if (!rateLimit.allowed) {
    throw new AppError(
      'RATE_LIMITED',
      'Terlalu banyak permintaan, coba beberapa saat lagi.'
    );
  }

  const parsedToken = TrackingTokenSchema.safeParse(input.trackingToken);
  const parsedApprovalId = UuidSchema.safeParse(input.approvalId);
  const parsedBody = DecideApprovalRequestSchema.safeParse(input.body);

  if (!parsedToken.success || !parsedApprovalId.success || !parsedBody.success) {
    const fields: Record<string, string[]> = {};
    if (!parsedToken.success) {
      fields.token = ['Format token pelacakan tidak valid'];
    }
    if (!parsedApprovalId.success) {
      fields.approvalId = ['ID persetujuan biaya harus berupa UUID yang valid'];
    }
    if (!parsedBody.success) {
      Object.assign(fields, zodIssuesToFields(parsedBody.error));
    }
    throw new AppError(
      'VALIDATION_ERROR',
      'Data keputusan persetujuan biaya tidak valid',
      fields
    );
  }

  const rpcResult = await deps.approvalRpc.decideCostApprovalAtomic({
    tracking_token: parsedToken.data,
    approval_id: parsedApprovalId.data,
    decision: parsedBody.data.decision,
  });

  switch (rpcResult.kind) {
    case 'not_found':
      // Anti-IDOR: identical 404 whether token does not exist or approval belongs to another ticket.
      throw new AppError(
        'NOT_FOUND',
        'Tiket atau pengajuan biaya tidak ditemukan'
      );
    case 'approval_already_decided':
      throw new AppError(
        'APPROVAL_ALREADY_DECIDED',
        `Persetujuan biaya sudah diputuskan sebelumnya (${rpcResult.current_status})`
      );
    case 'decided':
      break;
  }

  await publishSafely(deps.realtimePublisher, [
    {
      topic: buildWorkshopChannelTopic(rpcResult.workshop_id),
      event: 'approval.decided',
      payload: {
        workshop_id: rpcResult.workshop_id,
        ticket_id: rpcResult.ticket_id,
        ticket_code: rpcResult.ticket_code,
        approval_id: rpcResult.approval_id,
        approval_status: rpcResult.approval_status,
        ticket_status: rpcResult.ticket_status,
        customer_decided_at: rpcResult.customer_decided_at,
      },
    },
    {
      topic: buildWorkshopChannelTopic(rpcResult.workshop_id),
      event: 'queue.changed',
      payload: {
        workshop_id: rpcResult.workshop_id,
        ticket_id: rpcResult.ticket_id,
        ticket_status: rpcResult.ticket_status,
        queue_date: rpcResult.queue_date,
        updated_at: rpcResult.updated_at,
      },
    },
    {
      topic: buildTicketChannelTopic(rpcResult.tracking_token),
      event: 'ticket.updated',
      payload: {
        ticket_id: rpcResult.ticket_id,
        ticket_code: rpcResult.ticket_code,
        ticket_status: rpcResult.ticket_status,
        updated_at: rpcResult.updated_at,
      },
    },
  ]);

  return DecideApprovalResponseDtoSchema.parse({
    approval_id: rpcResult.approval_id,
    approval_status: rpcResult.approval_status,
    customer_decided_at: rpcResult.customer_decided_at,
    ticket_status: rpcResult.ticket_status,
  });
}

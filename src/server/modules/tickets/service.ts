import { z } from 'zod';
import {
  AddTicketItemRequestSchema,
  AppError,
  BroadcastEventSchema,
  buildTicketChannelTopic,
  buildWorkshopChannelTopic,
  CreateTicketRequestSchema,
  IdempotencyKeySchema,
  IndonesianPhoneE164Schema,
  ListTicketsQuerySchema,
  TrackingTokenSchema,
  UpdateTicketStatusRequestSchema,
  UuidSchema,
  type BroadcastEvent,
  type CreateTicketResponseDto,
  type HealthCheckDto,
  type ListTicketsResponseDto,
  type PublicTicketDto,
  type RateLimiterPort,
  type RateLimitPolicy,
  type RealtimePublisherPort,
  type StaffAuthPort,
  type TicketBoardItemDto,
  type TicketDetailDto,
  type TicketItemDto,
  type TicketRecord,
  type TicketRepoPort,
  type UpdateTicketStatusResponseDto,
  type WaLinkBuilderPort,
} from '@/contracts';
import { normalizeLicensePlate, toPublicTicketDto } from './sanitizer';
import {
  computeStatusTimestamps,
  getAllowedNextStatuses,
} from './state-machine';

export interface TicketsServiceDeps {
  staffAuth: StaffAuthPort;
  ticketRepo: TicketRepoPort;
  waLinkBuilder: WaLinkBuilderPort;
  realtimePublisher: RealtimePublisherPort;
  rateLimiter: RateLimiterPort;
  appBaseUrl?: string;
}

const PUBLIC_TRACK_RATE_LIMIT: RateLimitPolicy = {
  namespace: 'public_track',
  limit: 60,
  window_seconds: 60,
};

function toValidationFields(error: z.ZodError): Record<string, string[]> {
  const flattened = error.flatten();
  const fields: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fields[key] = messages.filter((m): m is string => typeof m === 'string');
    }
  }
  if (Object.keys(fields).length === 0 && flattened.formErrors.length > 0) {
    fields._form = flattened.formErrors;
  }
  return fields;
}

function resolveAppBaseUrl(appBaseUrl?: string): string {
  const raw = appBaseUrl?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

function getTodayWibDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function buildTrackingUrl(appBaseUrl: string | undefined, trackingToken: string): string {
  return `${resolveAppBaseUrl(appBaseUrl)}/track/${trackingToken}`;
}

function buildTicketWaLink(
  deps: TicketsServiceDeps,
  ticket: TicketRecord,
  trackingUrl: string
): string {
  return deps.waLinkBuilder.buildWaLink({
    customer_whatsapp: ticket.customer_whatsapp,
    condition: ticket.ticket_status,
    ticket_code: ticket.ticket_code,
    queue_number: ticket.queue_number,
    license_plate: ticket.license_plate,
    workshop_name: ticket.workshop_name,
    workshop_address: ticket.workshop_address,
    tracking_url: trackingUrl,
  });
}

function toCreateTicketResponseDto(
  deps: TicketsServiceDeps,
  ticket: TicketRecord
): CreateTicketResponseDto {
  const trackingUrl = buildTrackingUrl(deps.appBaseUrl, ticket.tracking_token);
  const waLink = buildTicketWaLink(deps, ticket, trackingUrl);

  return {
    id: ticket.id,
    ticket_code: ticket.ticket_code,
    queue_date: ticket.queue_date,
    queue_number: ticket.queue_number,
    ticket_status: ticket.ticket_status,
    license_plate: ticket.license_plate,
    customer_name_initial: ticket.customer_name_initial,
    complaint: ticket.complaint,
    tracking_token: ticket.tracking_token,
    tracking_url: trackingUrl,
    wa_link: waLink,
    created_at: ticket.created_at,
  };
}

async function safePublishBroadcast(
  deps: TicketsServiceDeps,
  event: BroadcastEvent
): Promise<void> {
  try {
    const validated = BroadcastEventSchema.parse(event);
    const result = await deps.realtimePublisher.publish(validated);
    if (!result.ok) {
      console.warn('[tickets] realtime broadcast failed', {
        event: validated.event,
        ticket_id: validated.payload.ticket_id,
        reason: result.error_message,
      });
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'unknown_error';
    console.warn('[tickets] realtime broadcast threw', {
      event: event.event,
      ticket_id: event.payload.ticket_id,
      reason,
    });
  }
}

export async function getHealthStatus(
  deps: TicketsServiceDeps
): Promise<HealthCheckDto> {
  let database: 'connected' | 'disconnected' = 'disconnected';
  try {
    const health = await deps.ticketRepo.checkHealth();
    database = health.database;
  } catch {
    database = 'disconnected';
  }

  return {
    status: database === 'connected' ? 'ok' : 'degraded',
    database,
    timestamp: new Date().toISOString(),
  };
}

export interface CreateTicketServiceInput {
  body: unknown;
  idempotencyKey?: string | null;
}

export interface CreateTicketServiceResult {
  ticket: CreateTicketResponseDto;
  isIdempotencyReplay: boolean;
}

export async function createTicket(
  deps: TicketsServiceDeps,
  input: CreateTicketServiceInput
): Promise<CreateTicketServiceResult> {
  const staff = await deps.staffAuth.requireAuthenticatedStaff();

  const bodyResult = CreateTicketRequestSchema.safeParse(input.body);
  if (!bodyResult.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Data tiket servis tidak valid.',
      toValidationFields(bodyResult.error)
    );
  }

  let normalizedIdempotencyKey: string | null = null;
  if (typeof input.idempotencyKey === 'string' && input.idempotencyKey.trim().length > 0) {
    const keyResult = IdempotencyKeySchema.safeParse(input.idempotencyKey);
    if (!keyResult.success) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Header X-Idempotency-Key tidak valid.',
        {
          'X-Idempotency-Key': keyResult.error.issues.map((issue) => issue.message),
        }
      );
    }
    normalizedIdempotencyKey = keyResult.data;
  }

  const parsed = bodyResult.data;
  const normalizedPlate = normalizeLicensePlate(parsed.license_plate);
  const normalizedPhone = deps.waLinkBuilder.normalizePhoneE164(
    parsed.customer_whatsapp
  );

  const phoneResult = IndonesianPhoneE164Schema.safeParse(normalizedPhone);
  if (!phoneResult.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Nomor WhatsApp pelanggan harus valid (Indonesia 08xx / 628xx).',
      {
        customer_whatsapp: phoneResult.error.issues.map((issue) => issue.message),
      }
    );
  }

  const normalizedInitial =
    parsed.customer_name_initial && parsed.customer_name_initial.length > 0
      ? parsed.customer_name_initial
      : null;

  if (normalizedIdempotencyKey !== null) {
    const existing = await deps.ticketRepo.findTicketByIdempotencyKey(
      staff.workshop_id,
      normalizedIdempotencyKey
    );
    if (existing) {
      if (normalizeLicensePlate(existing.license_plate) !== normalizedPlate) {
        throw new AppError(
          'IDEMPOTENCY_KEY_REUSED',
          'X-Idempotency-Key sudah digunakan untuk plat nomor kendaraan berbeda.'
        );
      }
      return {
        ticket: toCreateTicketResponseDto(deps, existing),
        isIdempotencyReplay: true,
      };
    }
  }

  const repoResult = await deps.ticketRepo.createTicket({
    workshop_id: staff.workshop_id,
    mechanic_id: parsed.mechanic_id ?? null,
    license_plate: normalizedPlate,
    customer_whatsapp: phoneResult.data,
    customer_name_initial: normalizedInitial,
    complaint: parsed.complaint,
    idempotency_key: normalizedIdempotencyKey,
    actor_name: staff.user_id,
  });

  if (repoResult.kind === 'idempotency_conflict') {
    throw new AppError(
      'IDEMPOTENCY_KEY_REUSED',
      'X-Idempotency-Key sudah digunakan untuk plat nomor kendaraan berbeda.'
    );
  }

  if (repoResult.kind === 'idempotency_hit') {
    if (normalizeLicensePlate(repoResult.ticket.license_plate) !== normalizedPlate) {
      throw new AppError(
        'IDEMPOTENCY_KEY_REUSED',
        'X-Idempotency-Key sudah digunakan untuk plat nomor kendaraan berbeda.'
      );
    }
    return {
      ticket: toCreateTicketResponseDto(deps, repoResult.ticket),
      isIdempotencyReplay: true,
    };
  }

  const createdTicket = repoResult.ticket;
  const responseDto = toCreateTicketResponseDto(deps, createdTicket);

  await safePublishBroadcast(deps, {
    topic: buildWorkshopChannelTopic(createdTicket.workshop_id),
    event: 'queue.changed',
    payload: {
      workshop_id: createdTicket.workshop_id,
      ticket_id: createdTicket.id,
      ticket_status: createdTicket.ticket_status,
      queue_date: createdTicket.queue_date,
      updated_at: createdTicket.updated_at,
    },
  });

  return {
    ticket: responseDto,
    isIdempotencyReplay: false,
  };
}

export async function listTickets(
  deps: TicketsServiceDeps,
  queryInput: Record<string, string | undefined>
): Promise<ListTicketsResponseDto> {
  const staff = await deps.staffAuth.requireAuthenticatedStaff();

  const sanitizedQuery: Record<string, string | undefined> = {
    status: queryInput.status?.trim() || undefined,
    date: queryInput.date?.trim() || undefined,
    plate: queryInput.plate?.trim() || undefined,
  };

  const queryResult = ListTicketsQuerySchema.safeParse(sanitizedQuery);
  if (!queryResult.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Parameter filter antrean tidak valid.',
      toValidationFields(queryResult.error)
    );
  }

  const filters = {
    ...queryResult.data,
    date: queryResult.data.date ?? getTodayWibDate(),
    plate: queryResult.data.plate
      ? normalizeLicensePlate(queryResult.data.plate)
      : undefined,
  };

  const records = await deps.ticketRepo.listTickets(staff.workshop_id, filters);
  const sorted = [...records].sort((a, b) => {
    if (a.queue_date !== b.queue_date) {
      return b.queue_date.localeCompare(a.queue_date);
    }
    return a.queue_number - b.queue_number;
  });

  const tickets: TicketBoardItemDto[] = sorted.map((record) => {
    const trackingUrl = buildTrackingUrl(deps.appBaseUrl, record.tracking_token);
    return {
      id: record.id,
      ticket_code: record.ticket_code,
      queue_date: record.queue_date,
      queue_number: record.queue_number,
      license_plate: record.license_plate,
      customer_name_initial: record.customer_name_initial,
      complaint: record.complaint,
      ticket_status: record.ticket_status,
      has_pending_approval: record.has_pending_approval,
      allowed_next_statuses: getAllowedNextStatuses(record.ticket_status, {
        hasPendingApproval: record.has_pending_approval,
      }),
      wa_link: buildTicketWaLink(deps, record, trackingUrl),
      updated_at: record.updated_at,
    };
  });

  return { tickets };
}

export async function getTicketDetail(
  deps: TicketsServiceDeps,
  ticketId: string
): Promise<TicketDetailDto> {
  const staff = await deps.staffAuth.requireAuthenticatedStaff();

  const idResult = UuidSchema.safeParse(ticketId);
  if (!idResult.success) {
    throw new AppError('VALIDATION_ERROR', 'ID tiket tidak valid.', {
      id: ['ID tiket harus berupa UUID yang valid'],
    });
  }

  const repoResult = await deps.ticketRepo.getTicketDetailById(
    staff.workshop_id,
    idResult.data
  );

  if (repoResult.kind === 'not_found') {
    throw new AppError('NOT_FOUND', 'Tiket servis tidak ditemukan.');
  }

  if (repoResult.kind === 'forbidden') {
    throw new AppError(
      'FORBIDDEN',
      'Anda tidak memiliki akses ke tiket bengkel lain.'
    );
  }

  const ticket = repoResult.ticket;
  const trackingUrl = buildTrackingUrl(deps.appBaseUrl, ticket.tracking_token);
  const waLink = buildTicketWaLink(deps, ticket, trackingUrl);

  return {
    id: ticket.id,
    workshop_id: ticket.workshop_id,
    mechanic_id: ticket.mechanic_id,
    ticket_code: ticket.ticket_code,
    queue_date: ticket.queue_date,
    queue_number: ticket.queue_number,
    license_plate: ticket.license_plate,
    customer_whatsapp: ticket.customer_whatsapp,
    customer_name_initial: ticket.customer_name_initial,
    complaint: ticket.complaint,
    ticket_status: ticket.ticket_status,
    tracking_token: ticket.tracking_token,
    tracking_url: trackingUrl,
    wa_link: waLink,
    has_pending_approval: ticket.has_pending_approval,
    allowed_next_statuses: getAllowedNextStatuses(ticket.ticket_status, {
      hasPendingApproval: ticket.has_pending_approval,
    }),
    ready_at: ticket.ready_at,
    picked_up_at: ticket.picked_up_at,
    created_at: ticket.created_at,
    updated_at: ticket.updated_at,
    items: ticket.items,
    approvals: ticket.approvals,
    timeline: ticket.timeline,
  };
}

export interface UpdateTicketStatusServiceInput {
  ticketId: string;
  body: unknown;
  allowPlannedCancel?: boolean;
}

export async function updateTicketStatus(
  deps: TicketsServiceDeps,
  input: UpdateTicketStatusServiceInput
): Promise<UpdateTicketStatusResponseDto> {
  const staff = await deps.staffAuth.requireAuthenticatedStaff();

  const idResult = UuidSchema.safeParse(input.ticketId);
  if (!idResult.success) {
    throw new AppError('VALIDATION_ERROR', 'ID tiket tidak valid.', {
      id: ['ID tiket harus berupa UUID yang valid'],
    });
  }

  const bodyResult = UpdateTicketStatusRequestSchema.safeParse(input.body);
  if (!bodyResult.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Payload pembaruan status tiket tidak valid.',
      toValidationFields(bodyResult.error)
    );
  }

  const parsed = bodyResult.data;
  const allowPlannedCancel = input.allowPlannedCancel ?? false;

  if (parsed.next_status === 'DIBATALKAN' && !allowPlannedCancel) {
    throw new AppError(
      'INVALID_STATUS_TRANSITION',
      'Transisi status ke DIBATALKAN belum diaktifkan pada MVP v1.'
    );
  }

  const repoResult = await deps.ticketRepo.updateTicketStatus({
    workshop_id: staff.workshop_id,
    ticket_id: idResult.data,
    expected_current_status: parsed.expected_current_status,
    next_status: parsed.next_status,
    note: parsed.note,
    actor_name: staff.user_id,
  });

  if (repoResult.kind === 'not_found') {
    throw new AppError('NOT_FOUND', 'Tiket servis tidak ditemukan.');
  }

  if (repoResult.kind === 'forbidden') {
    throw new AppError(
      'FORBIDDEN',
      'Anda tidak memiliki akses untuk mengubah status tiket bengkel lain.'
    );
  }

  if (repoResult.kind === 'stale_state') {
    throw new AppError(
      'STALE_TICKET_STATE',
      `Status tiket sudah berubah menjadi ${repoResult.current_status}. Silakan segarkan papan antrean.`
    );
  }

  if (repoResult.kind === 'pending_approval_unresolved') {
    throw new AppError(
      'PENDING_APPROVAL_UNRESOLVED',
      'Tidak dapat memindahkan status secara manual karena persetujuan biaya pelanggan masih berstatus pending.'
    );
  }

  if (repoResult.kind === 'invalid_transition') {
    throw new AppError(
      'INVALID_STATUS_TRANSITION',
      `Transisi status dari ${repoResult.current_status} ke ${parsed.next_status} tidak diizinkan.`
    );
  }

  const updated = repoResult.ticket;
  const timestamps = computeStatusTimestamps({
    nextStatus: updated.ticket_status,
    existingReadyAt: updated.ready_at,
    existingPickedUpAt: updated.picked_up_at,
    nowIso: updated.updated_at,
  });
  const trackingUrl = buildTrackingUrl(deps.appBaseUrl, updated.tracking_token);
  const waLink = buildTicketWaLink(deps, updated, trackingUrl);

  await safePublishBroadcast(deps, {
    topic: buildTicketChannelTopic(updated.tracking_token),
    event: 'ticket.updated',
    payload: {
      ticket_id: updated.id,
      ticket_code: updated.ticket_code,
      ticket_status: updated.ticket_status,
      updated_at: updated.updated_at,
    },
  });

  await safePublishBroadcast(deps, {
    topic: buildWorkshopChannelTopic(updated.workshop_id),
    event: 'queue.changed',
    payload: {
      workshop_id: updated.workshop_id,
      ticket_id: updated.id,
      ticket_status: updated.ticket_status,
      queue_date: updated.queue_date,
      updated_at: updated.updated_at,
    },
  });

  return {
    id: updated.id,
    ticket_code: updated.ticket_code,
    queue_date: updated.queue_date,
    queue_number: updated.queue_number,
    license_plate: updated.license_plate,
    customer_name_initial: updated.customer_name_initial,
    complaint: updated.complaint,
    ticket_status: updated.ticket_status,
    has_pending_approval: updated.has_pending_approval,
    allowed_next_statuses: getAllowedNextStatuses(updated.ticket_status, {
      hasPendingApproval: updated.has_pending_approval,
      allowPlannedCancel,
    }),
    wa_link: waLink,
    ready_at: timestamps.ready_at,
    picked_up_at: timestamps.picked_up_at,
    updated_at: updated.updated_at,
  };
}

export interface AddTicketItemServiceInput {
  ticketId: string;
  body: unknown;
}

export async function addTicketItem(
  deps: TicketsServiceDeps,
  input: AddTicketItemServiceInput
): Promise<TicketItemDto> {
  const staff = await deps.staffAuth.requireAuthenticatedStaff();

  const idResult = UuidSchema.safeParse(input.ticketId);
  if (!idResult.success) {
    throw new AppError('VALIDATION_ERROR', 'ID tiket tidak valid.', {
      id: ['ID tiket harus berupa UUID yang valid'],
    });
  }

  const bodyResult = AddTicketItemRequestSchema.safeParse(input.body);
  if (!bodyResult.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Data item servis tidak valid.',
      toValidationFields(bodyResult.error)
    );
  }

  const parsed = bodyResult.data;
  const repoResult = await deps.ticketRepo.addTicketItem({
    workshop_id: staff.workshop_id,
    ticket_id: idResult.data,
    item_name: parsed.item_name,
    quantity: parsed.quantity,
    price: parsed.price,
  });

  if (repoResult.kind === 'not_found') {
    throw new AppError('NOT_FOUND', 'Tiket servis tidak ditemukan.');
  }

  if (repoResult.kind === 'forbidden') {
    throw new AppError(
      'FORBIDDEN',
      'Anda tidak memiliki akses untuk menambah item pada tiket bengkel lain.'
    );
  }

  if (repoResult.kind === 'ticket_locked') {
    throw new AppError(
      'TICKET_LOCKED',
      `Item servis tidak dapat ditambahkan karena tiket sudah berstatus ${repoResult.current_status}.`
    );
  }

  return repoResult.item;
}

export interface GetPublicTrackServiceInput {
  token: string;
  clientIp: string;
}

export async function getPublicTrack(
  deps: TicketsServiceDeps,
  input: GetPublicTrackServiceInput
): Promise<PublicTicketDto> {
  const rateLimit = await deps.rateLimiter.check(
    input.clientIp,
    PUBLIC_TRACK_RATE_LIMIT
  );

  if (!rateLimit.allowed) {
    throw new AppError(
      'RATE_LIMITED',
      'Terlalu banyak permintaan pelacakan. Silakan coba beberapa saat lagi.'
    );
  }

  const tokenResult = TrackingTokenSchema.safeParse(input.token);
  if (!tokenResult.success) {
    throw new AppError('VALIDATION_ERROR', 'Token pelacakan tidak valid.', {
      token: tokenResult.error.issues.map((issue) => issue.message),
    });
  }

  const source = await deps.ticketRepo.getPublicTicketByToken(tokenResult.data);
  if (source === null) {
    throw new AppError(
      'NOT_FOUND',
      'Tiket tidak ditemukan, periksa ulang tautan WhatsApp Anda.'
    );
  }

  return toPublicTicketDto(source);
}

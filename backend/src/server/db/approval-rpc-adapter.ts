import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AppError,
  ApprovalDecisionSchema,
  ApprovalStatusSchema,
  TicketStatusSchema,
  type ApprovalRpcPort,
  type CreateCostApprovalAtomicInput,
  type CreateCostApprovalAtomicResult,
  type DecideCostApprovalAtomicInput,
  type DecideCostApprovalAtomicResult,
} from '@/contracts';

interface CreateApprovalRpcRow {
  approval_id: string;
  service_ticket_id: string;
  additional_cost_amount: number | string;
  description: string;
  approval_status: string;
  customer_decided_at: string | null;
  approval_created_at: string;
  ticket_status: string;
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

interface DecideApprovalRpcRow {
  approval_id: string;
  approval_status: string;
  customer_decided_at: string;
  ticket_status: string;
  workshop_id: string;
  ticket_id: string;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  tracking_token: string;
  updated_at: string;
}

interface PostgrestErrorShape {
  code?: string;
  message?: string;
}

function normalizeIsoTimestamp(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toISOString();
}

function mapCreateRpcError(
  err: PostgrestErrorShape
): CreateCostApprovalAtomicResult {
  const code = err.code ?? '';
  const message = err.message ?? '';

  if (code === 'P0404' || message.includes('SERVISRODA_NOT_FOUND')) {
    return { kind: 'not_found' };
  }

  if (code === 'P0403' || message.includes('SERVISRODA_FORBIDDEN')) {
    return { kind: 'forbidden' };
  }

  if (
    code === 'P0409' ||
    message.includes('SERVISRODA_INVALID_STATUS_TRANSITION')
  ) {
    const match = message.match(/SERVISRODA_INVALID_STATUS_TRANSITION:([A-Z_]+)/);
    const parsedStatus = match?.[1]
      ? TicketStatusSchema.safeParse(match[1])
      : null;
    return {
      kind: 'invalid_status_transition',
      current_status:
        parsedStatus && parsedStatus.success ? parsedStatus.data : 'ANTRE',
    };
  }

  if (
    code === 'P0410' ||
    message.includes('SERVISRODA_PENDING_APPROVAL_EXISTS')
  ) {
    return { kind: 'pending_approval_exists' };
  }

  if (code === 'P0400' || message.includes('SERVISRODA_VALIDATION_ERROR')) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Input pengajuan persetujuan biaya tidak valid.'
    );
  }

  throw new AppError(
    'INTERNAL_ERROR',
    'Gagal mengajukan persetujuan biaya tambahan secara atomik.'
  );
}

function mapDecideRpcError(
  err: PostgrestErrorShape
): DecideCostApprovalAtomicResult {
  const code = err.code ?? '';
  const message = err.message ?? '';

  if (code === 'P0404' || message.includes('SERVISRODA_NOT_FOUND')) {
    return { kind: 'not_found' };
  }

  if (
    code === 'P0411' ||
    message.includes('SERVISRODA_APPROVAL_ALREADY_DECIDED')
  ) {
    const match = message.match(
      /SERVISRODA_APPROVAL_ALREADY_DECIDED:([a-z_]+)/
    );
    const parsedDecision = match?.[1]
      ? ApprovalDecisionSchema.safeParse(match[1])
      : null;
    return {
      kind: 'approval_already_decided',
      current_status:
        parsedDecision && parsedDecision.success
          ? parsedDecision.data
          : 'approved',
    };
  }

  if (code === 'P0400' || message.includes('SERVISRODA_VALIDATION_ERROR')) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Keputusan persetujuan biaya tidak valid.'
    );
  }

  throw new AppError(
    'INTERNAL_ERROR',
    'Gagal menyimpan keputusan persetujuan biaya secara atomik.'
  );
}

export class SupabaseApprovalRpcAdapter implements ApprovalRpcPort {
  private readonly adminClient: SupabaseClient;

  public constructor(adminClient: SupabaseClient) {
    this.adminClient = adminClient;
  }

  public async createCostApprovalAtomic(
    input: CreateCostApprovalAtomicInput
  ): Promise<CreateCostApprovalAtomicResult> {
    const { data, error } = await this.adminClient.rpc(
      'rpc_create_cost_approval_atomic',
      {
        p_ticket_id: input.ticket_id,
        p_workshop_id: input.workshop_id,
        p_amount: input.additional_cost_amount,
        p_description: input.description,
        p_actor: input.actor,
      }
    );

    if (error) {
      return mapCreateRpcError(error);
    }

    const rows = (
      Array.isArray(data) ? data : [data]
    ) as CreateApprovalRpcRow[];
    const row = rows[0];

    if (!row) {
      throw new AppError(
        'INTERNAL_ERROR',
        'RPC persetujuan biaya tidak mengembalikan data.'
      );
    }

    return {
      kind: 'created',
      approval: {
        id: row.approval_id,
        service_ticket_id: row.service_ticket_id,
        additional_cost_amount: Number(row.additional_cost_amount),
        description: row.description,
        approval_status: ApprovalStatusSchema.parse(row.approval_status),
        customer_decided_at: row.customer_decided_at
          ? normalizeIsoTimestamp(row.customer_decided_at)
          : null,
        created_at: normalizeIsoTimestamp(row.approval_created_at),
      },
      ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
      workshop_id: row.workshop_id,
      tracking_token: row.tracking_token,
      customer_whatsapp: row.customer_whatsapp,
      ticket_code: row.ticket_code,
      queue_date: row.queue_date,
      queue_number: row.queue_number,
      license_plate: row.license_plate,
      workshop_name: row.workshop_name,
      workshop_address: row.workshop_address,
      updated_at: normalizeIsoTimestamp(row.updated_at),
    };
  }

  public async decideCostApprovalAtomic(
    input: DecideCostApprovalAtomicInput
  ): Promise<DecideCostApprovalAtomicResult> {
    const { data, error } = await this.adminClient.rpc(
      'rpc_decide_cost_approval_atomic',
      {
        p_tracking_token: input.tracking_token,
        p_approval_id: input.approval_id,
        p_decision: input.decision,
      }
    );

    if (error) {
      return mapDecideRpcError(error);
    }

    const rows = (
      Array.isArray(data) ? data : [data]
    ) as DecideApprovalRpcRow[];
    const row = rows[0];

    if (!row) {
      throw new AppError(
        'INTERNAL_ERROR',
        'RPC keputusan biaya tidak mengembalikan data.'
      );
    }

    return {
      kind: 'decided',
      approval_id: row.approval_id,
      approval_status: ApprovalDecisionSchema.parse(row.approval_status),
      customer_decided_at: normalizeIsoTimestamp(row.customer_decided_at),
      ticket_status: 'DIKERJAKAN',
      workshop_id: row.workshop_id,
      ticket_id: row.ticket_id,
      ticket_code: row.ticket_code,
      queue_date: row.queue_date,
      queue_number: row.queue_number,
      tracking_token: row.tracking_token,
      updated_at: normalizeIsoTimestamp(row.updated_at),
    };
  }
}

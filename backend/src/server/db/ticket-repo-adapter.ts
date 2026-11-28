import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AppError,
  ApprovalStatusSchema,
  TicketStatusSchema,
  type AddTicketItemRepoInput,
  type AddTicketItemRepoResult,
  type ApprovalDto,
  type CreateTicketRepoInput,
  type CreateTicketRepoResult,
  type GetTicketDetailRepoResult,
  type ListTicketsQuery,
  type PublicApprovalDto,
  type PublicTicketItemDto,
  type PublicTicketSourceRecord,
  type PublicTimelineEntryDto,
  type StatusLogDto,
  type TicketDetailRecord,
  type TicketItemDto,
  type TicketRecord,
  type TicketRepoPort,
  type TicketStatus,
  type UpdateTicketStatusRepoInput,
  type UpdateTicketStatusRepoResult,
} from '@/contracts';

interface WorkshopMetaRow {
  name: string;
  address: string | null;
}

interface ApprovalStatusOnlyRow {
  approval_status: string;
}

interface TicketRow {
  id: string;
  workshop_id: string;
  mechanic_id: string | null;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  license_plate: string;
  customer_whatsapp: string;
  customer_name_initial: string | null;
  complaint: string;
  ticket_status: string;
  tracking_token: string;
  ready_at: string | null;
  picked_up_at: string | null;
  created_at: string;
  updated_at: string;
  workshops?: WorkshopMetaRow | WorkshopMetaRow[] | null;
  cost_approvals?: ApprovalStatusOnlyRow[] | null;
}

interface CreateTicketRpcRow {
  outcome: 'created' | 'idempotency_hit' | 'idempotency_conflict';
  existing_license_plate: string | null;
  id: string | null;
  workshop_id: string | null;
  workshop_name: string | null;
  workshop_address: string | null;
  mechanic_id: string | null;
  ticket_code: string | null;
  queue_date: string | null;
  queue_number: number | null;
  license_plate: string | null;
  customer_whatsapp: string | null;
  customer_name_initial: string | null;
  complaint: string | null;
  ticket_status: string | null;
  tracking_token: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface UpdateTicketStatusRpcRow {
  outcome:
    | 'updated'
    | 'stale_state'
    | 'pending_approval_unresolved'
    | 'invalid_transition'
    | 'forbidden'
    | 'not_found';
  current_status: string | null;
  has_pending_approval: boolean;
  id: string | null;
  workshop_id: string | null;
  workshop_name: string | null;
  workshop_address: string | null;
  mechanic_id: string | null;
  ticket_code: string | null;
  queue_date: string | null;
  queue_number: number | null;
  license_plate: string | null;
  customer_whatsapp: string | null;
  customer_name_initial: string | null;
  complaint: string | null;
  ticket_status: string | null;
  tracking_token: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface TicketItemRow {
  id: string;
  service_ticket_id: string;
  item_name: string;
  quantity: number;
  price: number | string;
  created_at: string;
}

interface CostApprovalRow {
  id: string;
  service_ticket_id: string;
  additional_cost_amount: number | string;
  description: string;
  approval_status: string;
  customer_decided_at: string | null;
  created_at: string;
}

interface StatusLogRow {
  id: string;
  previous_status: string | null;
  new_status: string;
  changed_by: string;
  changed_at_note: string | null;
  created_at: string;
}

interface PublicTicketRow {
  id: string;
  ticket_code: string;
  queue_date: string;
  queue_number: number;
  license_plate: string;
  customer_name_initial: string | null;
  complaint: string;
  ticket_status: string;
  ready_at: string | null;
  picked_up_at: string | null;
  workshops: WorkshopMetaRow | WorkshopMetaRow[] | null;
}

const LOCKED_TICKET_STATUSES = new Set<TicketStatus>([
  'SELESAI',
  'DIAMBIL',
  'DIBATALKAN',
]);

function normalizeIsoTimestamp(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toISOString();
}

function normalizeOptionalTimestamp(value: string | null): string | null {
  return value ? normalizeIsoTimestamp(value) : null;
}

function escapeSqlLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function extractWorkshopMeta(
  relation: WorkshopMetaRow | WorkshopMetaRow[] | null | undefined
): WorkshopMetaRow {
  if (!relation) {
    return { name: '', address: null };
  }
  if (Array.isArray(relation)) {
    return relation[0] ?? { name: '', address: null };
  }
  return relation;
}

function mapTicketRowToRecord(row: TicketRow): TicketRecord {
  const workshop = extractWorkshopMeta(row.workshops);
  const hasPendingApproval = Boolean(
    row.cost_approvals?.some((item) => item.approval_status === 'pending')
  );

  return {
    id: row.id,
    workshop_id: row.workshop_id,
    workshop_name: workshop.name,
    workshop_address: workshop.address,
    mechanic_id: row.mechanic_id,
    ticket_code: row.ticket_code,
    queue_date: row.queue_date,
    queue_number: row.queue_number,
    license_plate: row.license_plate,
    customer_whatsapp: row.customer_whatsapp,
    customer_name_initial: row.customer_name_initial,
    complaint: row.complaint,
    ticket_status: TicketStatusSchema.parse(row.ticket_status),
    tracking_token: row.tracking_token,
    has_pending_approval: hasPendingApproval,
    ready_at: normalizeOptionalTimestamp(row.ready_at),
    picked_up_at: normalizeOptionalTimestamp(row.picked_up_at),
    created_at: normalizeIsoTimestamp(row.created_at),
    updated_at: normalizeIsoTimestamp(row.updated_at),
  };
}

function mapRpcTicketToRecord(
  row: CreateTicketRpcRow | UpdateTicketStatusRpcRow,
  hasPendingApproval: boolean
): TicketRecord {
  if (
    !row.id ||
    !row.workshop_id ||
    !row.workshop_name ||
    !row.ticket_code ||
    !row.queue_date ||
    row.queue_number === null ||
    !row.license_plate ||
    !row.customer_whatsapp ||
    !row.complaint ||
    !row.ticket_status ||
    !row.tracking_token ||
    !row.created_at ||
    !row.updated_at
  ) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Respons data tiket dari database tidak lengkap.'
    );
  }

  return {
    id: row.id,
    workshop_id: row.workshop_id,
    workshop_name: row.workshop_name,
    workshop_address: row.workshop_address,
    mechanic_id: row.mechanic_id,
    ticket_code: row.ticket_code,
    queue_date: row.queue_date,
    queue_number: row.queue_number,
    license_plate: row.license_plate,
    customer_whatsapp: row.customer_whatsapp,
    customer_name_initial: row.customer_name_initial,
    complaint: row.complaint,
    ticket_status: TicketStatusSchema.parse(row.ticket_status),
    tracking_token: row.tracking_token,
    has_pending_approval: hasPendingApproval,
    ready_at: normalizeOptionalTimestamp(row.ready_at),
    picked_up_at: normalizeOptionalTimestamp(row.picked_up_at),
    created_at: normalizeIsoTimestamp(row.created_at),
    updated_at: normalizeIsoTimestamp(row.updated_at),
  };
}

export class SupabaseTicketRepoAdapter implements TicketRepoPort {
  private readonly adminClient: SupabaseClient;

  public constructor(adminClient: SupabaseClient) {
    this.adminClient = adminClient;
  }

  public async checkHealth(): Promise<{
    database: 'connected' | 'disconnected';
  }> {
    try {
      const { error } = await this.adminClient
        .from('workshops')
        .select('id', { head: true, count: 'exact' })
        .limit(1);

      return { database: error ? 'disconnected' : 'connected' };
    } catch {
      return { database: 'disconnected' };
    }
  }

  public async findTicketByIdempotencyKey(
    workshopId: string,
    idempotencyKey: string
  ): Promise<TicketRecord | null> {
    const { data, error } = await this.adminClient
      .from('service_tickets')
      .select(
        'id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number, license_plate, customer_whatsapp, customer_name_initial, complaint, ticket_status, tracking_token, ready_at, picked_up_at, created_at, updated_at, workshops!inner(name, address), cost_approvals(approval_status)'
      )
      .eq('workshop_id', workshopId)
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();

    if (error) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal memeriksa kunci idempoten tiket.'
      );
    }

    if (!data) {
      return null;
    }

    return mapTicketRowToRecord(data as TicketRow);
  }

  public async createTicket(
    input: CreateTicketRepoInput
  ): Promise<CreateTicketRepoResult> {
    const { data, error } = await this.adminClient.rpc(
      'rpc_create_ticket_atomic',
      {
        p_workshop_id: input.workshop_id,
        p_mechanic_id: input.mechanic_id,
        p_license_plate: input.license_plate,
        p_customer_whatsapp: input.customer_whatsapp,
        p_customer_name_initial: input.customer_name_initial,
        p_complaint: input.complaint,
        p_idempotency_key: input.idempotency_key,
        p_actor_name: input.actor_name,
      }
    );

    if (error) {
      if (
        error.code === 'P0404' ||
        error.message.includes('SERVISRODA_MECHANIC_NOT_FOUND') ||
        error.message.includes('SERVISRODA_NOT_FOUND')
      ) {
        throw new AppError(
          'NOT_FOUND',
          'Mekanik atau bengkel tidak ditemukan.'
        );
      }

      if (
        error.code === 'P0403' ||
        error.message.includes('SERVISRODA_MECHANIC_FORBIDDEN')
      ) {
        throw new AppError(
          'FORBIDDEN',
          'Mekanik tidak terdaftar pada bengkel Anda.'
        );
      }

      throw new AppError('INTERNAL_ERROR', 'Gagal membuat tiket servis baru.');
    }

    const rows = (Array.isArray(data) ? data : [data]) as CreateTicketRpcRow[];
    const row = rows[0];
    if (!row) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Database tidak mengembalikan hasil pembuatan tiket.'
      );
    }

    if (row.outcome === 'idempotency_conflict') {
      return {
        kind: 'idempotency_conflict',
        existing_license_plate: row.existing_license_plate ?? '',
      };
    }

    if (row.outcome === 'idempotency_hit') {
      let hasPending = false;
      if (row.id) {
        const { data: pendingRows } = await this.adminClient
          .from('cost_approvals')
          .select('id')
          .eq('service_ticket_id', row.id)
          .eq('approval_status', 'pending')
          .limit(1);
        hasPending = Boolean(pendingRows && pendingRows.length > 0);
      }

      return {
        kind: 'idempotency_hit',
        ticket: mapRpcTicketToRecord(row, hasPending),
      };
    }

    return {
      kind: 'created',
      ticket: mapRpcTicketToRecord(row, false),
    };
  }

  public async listTickets(
    workshopId: string,
    filters: ListTicketsQuery
  ): Promise<TicketRecord[]> {
    let query = this.adminClient
      .from('service_tickets')
      .select(
        'id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number, license_plate, customer_whatsapp, customer_name_initial, complaint, ticket_status, tracking_token, ready_at, picked_up_at, created_at, updated_at, workshops!inner(name, address), cost_approvals(approval_status)'
      )
      .eq('workshop_id', workshopId);

    if (filters.status) {
      query = query.eq('ticket_status', filters.status);
    }

    if (filters.date) {
      query = query.eq('queue_date', filters.date);
    }

    if (filters.plate && filters.plate.trim().length > 0) {
      const escapedPlate = escapeSqlLikePattern(filters.plate.trim());
      query = query.ilike('license_plate', `%${escapedPlate}%`);
    }

    const { data, error } = await query
      .order('queue_date', { ascending: false })
      .order('queue_number', { ascending: true });

    if (error) {
      throw new AppError('INTERNAL_ERROR', 'Gagal memuat daftar antrean tiket.');
    }

    return ((data ?? []) as TicketRow[]).map(mapTicketRowToRecord);
  }

  public async getTicketDetailById(
    workshopId: string,
    ticketId: string
  ): Promise<GetTicketDetailRepoResult> {
    const { data: ticketData, error: ticketError } = await this.adminClient
      .from('service_tickets')
      .select(
        'id, workshop_id, mechanic_id, ticket_code, queue_date, queue_number, license_plate, customer_whatsapp, customer_name_initial, complaint, ticket_status, tracking_token, ready_at, picked_up_at, created_at, updated_at, workshops!inner(name, address)'
      )
      .eq('id', ticketId)
      .maybeSingle();

    if (ticketError) {
      throw new AppError('INTERNAL_ERROR', 'Gagal mengambil detail tiket.');
    }

    if (!ticketData) {
      return { kind: 'not_found' };
    }

    const ticketRow = ticketData as TicketRow;
    if (ticketRow.workshop_id !== workshopId) {
      return { kind: 'forbidden' };
    }

    const [itemsResult, approvalsResult, logsResult] = await Promise.all([
      this.adminClient
        .from('ticket_items')
        .select('id, service_ticket_id, item_name, quantity, price, created_at')
        .eq('service_ticket_id', ticketId)
        .order('created_at', { ascending: true }),
      this.adminClient
        .from('cost_approvals')
        .select(
          'id, service_ticket_id, additional_cost_amount, description, approval_status, customer_decided_at, created_at'
        )
        .eq('service_ticket_id', ticketId)
        .order('created_at', { ascending: true }),
      this.adminClient
        .from('status_logs')
        .select(
          'id, previous_status, new_status, changed_by, changed_at_note, created_at'
        )
        .eq('service_ticket_id', ticketId)
        .order('created_at', { ascending: true }),
    ]);

    if (itemsResult.error || approvalsResult.error || logsResult.error) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal mengambil rincian item, persetujuan, atau riwayat status tiket.'
      );
    }

    const items: TicketItemDto[] = (
      (itemsResult.data ?? []) as TicketItemRow[]
    ).map((item) => ({
      id: item.id,
      service_ticket_id: item.service_ticket_id,
      item_name: item.item_name,
      quantity: item.quantity,
      price: Number(item.price),
      created_at: normalizeIsoTimestamp(item.created_at),
    }));

    const approvalRows = (approvalsResult.data ?? []) as CostApprovalRow[];
    const approvals: ApprovalDto[] = approvalRows.map((approval) => ({
      id: approval.id,
      service_ticket_id: approval.service_ticket_id,
      additional_cost_amount: Number(approval.additional_cost_amount),
      description: approval.description,
      approval_status: ApprovalStatusSchema.parse(approval.approval_status),
      customer_decided_at: normalizeOptionalTimestamp(
        approval.customer_decided_at
      ),
      created_at: normalizeIsoTimestamp(approval.created_at),
    }));

    const timeline: StatusLogDto[] = (
      (logsResult.data ?? []) as StatusLogRow[]
    ).map((log) => ({
      id: log.id,
      previous_status: log.previous_status
        ? TicketStatusSchema.parse(log.previous_status)
        : null,
      new_status: TicketStatusSchema.parse(log.new_status),
      changed_by: log.changed_by,
      changed_at_note: log.changed_at_note,
      created_at: normalizeIsoTimestamp(log.created_at),
    }));

    const baseRecord = mapTicketRowToRecord({
      ...ticketRow,
      cost_approvals: approvalRows.map((a) => ({
        approval_status: a.approval_status,
      })),
    });

    const detail: TicketDetailRecord = {
      ...baseRecord,
      items,
      approvals,
      timeline,
    };

    return { kind: 'found', ticket: detail };
  }

  public async updateTicketStatus(
    input: UpdateTicketStatusRepoInput
  ): Promise<UpdateTicketStatusRepoResult> {
    const { data, error } = await this.adminClient.rpc(
      'rpc_update_ticket_status_atomic',
      {
        p_workshop_id: input.workshop_id,
        p_ticket_id: input.ticket_id,
        p_expected_current_status: input.expected_current_status ?? null,
        p_next_status: input.next_status,
        p_note: input.note ?? null,
        p_actor_name: input.actor_name,
      }
    );

    if (error) {
      throw new AppError('INTERNAL_ERROR', 'Gagal memperbarui status tiket.');
    }

    const rows = (
      Array.isArray(data) ? data : [data]
    ) as UpdateTicketStatusRpcRow[];
    const row = rows[0];
    if (!row) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Database tidak mengembalikan hasil pembaruan status tiket.'
      );
    }

    switch (row.outcome) {
      case 'not_found':
        return { kind: 'not_found' };
      case 'forbidden':
        return { kind: 'forbidden' };
      case 'stale_state':
        return {
          kind: 'stale_state',
          current_status: TicketStatusSchema.parse(row.current_status),
        };
      case 'pending_approval_unresolved':
        return { kind: 'pending_approval_unresolved' };
      case 'invalid_transition':
        return {
          kind: 'invalid_transition',
          current_status: TicketStatusSchema.parse(row.current_status),
        };
      case 'updated':
        return {
          kind: 'updated',
          ticket: mapRpcTicketToRecord(row, row.has_pending_approval),
        };
    }
  }

  public async addTicketItem(
    input: AddTicketItemRepoInput
  ): Promise<AddTicketItemRepoResult> {
    const { data: ticketData, error: ticketError } = await this.adminClient
      .from('service_tickets')
      .select('id, workshop_id, ticket_status')
      .eq('id', input.ticket_id)
      .maybeSingle();

    if (ticketError) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal memeriksa status tiket sebelum menambah item.'
      );
    }

    if (!ticketData) {
      return { kind: 'not_found' };
    }

    const ticket = ticketData as {
      id: string;
      workshop_id: string;
      ticket_status: string;
    };

    if (ticket.workshop_id !== input.workshop_id) {
      return { kind: 'forbidden' };
    }

    const currentStatus = TicketStatusSchema.parse(ticket.ticket_status);
    if (LOCKED_TICKET_STATUSES.has(currentStatus)) {
      return { kind: 'ticket_locked', current_status: currentStatus };
    }

    const { data: inserted, error: insertError } = await this.adminClient
      .from('ticket_items')
      .insert({
        service_ticket_id: input.ticket_id,
        item_name: input.item_name,
        quantity: input.quantity,
        price: input.price,
      })
      .select('id, service_ticket_id, item_name, quantity, price, created_at')
      .single();

    if (insertError) {
      if (
        insertError.code === 'P0413' ||
        insertError.message.includes('SERVISRODA_TICKET_LOCKED')
      ) {
        const lockedMatch = insertError.message.match(
          /SERVISRODA_TICKET_LOCKED:([A-Z_]+)/
        );
        const lockedStatus = lockedMatch?.[1]
          ? TicketStatusSchema.parse(lockedMatch[1])
          : currentStatus;
        return { kind: 'ticket_locked', current_status: lockedStatus };
      }

      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal menyimpan item servis ke database.'
      );
    }

    const row = inserted as TicketItemRow;
    return {
      kind: 'created',
      item: {
        id: row.id,
        service_ticket_id: row.service_ticket_id,
        item_name: row.item_name,
        quantity: row.quantity,
        price: Number(row.price),
        created_at: normalizeIsoTimestamp(row.created_at),
      },
    };
  }

  public async getPublicTicketByToken(
    trackingToken: string
  ): Promise<PublicTicketSourceRecord | null> {
    // Strictly exclude customer_whatsapp from the query projection.
    const { data: ticketData, error: ticketError } = await this.adminClient
      .from('service_tickets')
      .select(
        'id, ticket_code, queue_date, queue_number, license_plate, customer_name_initial, complaint, ticket_status, ready_at, picked_up_at, workshops!inner(name, address)'
      )
      .eq('tracking_token', trackingToken)
      .maybeSingle();

    if (ticketError) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal mengambil data pelacakan tiket.'
      );
    }

    if (!ticketData) {
      return null;
    }

    const ticket = ticketData as PublicTicketRow;
    const workshop = extractWorkshopMeta(ticket.workshops);

    const [itemsResult, approvalsResult, logsResult] = await Promise.all([
      this.adminClient
        .from('ticket_items')
        .select('id, item_name, quantity, price')
        .eq('service_ticket_id', ticket.id)
        .order('created_at', { ascending: true }),
      this.adminClient
        .from('cost_approvals')
        .select(
          'id, additional_cost_amount, description, approval_status, customer_decided_at, created_at'
        )
        .eq('service_ticket_id', ticket.id)
        .order('created_at', { ascending: false }),
      this.adminClient
        .from('status_logs')
        .select('new_status, changed_at_note, created_at')
        .eq('service_ticket_id', ticket.id)
        .order('created_at', { ascending: true }),
    ]);

    if (itemsResult.error || approvalsResult.error || logsResult.error) {
      throw new AppError(
        'INTERNAL_ERROR',
        'Gagal memuat rincian pelacakan publik tiket.'
      );
    }

    const items: PublicTicketItemDto[] = (
      (itemsResult.data ?? []) as Array<{
        id: string;
        item_name: string;
        quantity: number;
        price: number | string;
      }>
    ).map((item) => ({
      id: item.id,
      item_name: item.item_name,
      quantity: item.quantity,
      price: Number(item.price),
    }));

    const approvalRows = (approvalsResult.data ?? []) as Array<{
      id: string;
      additional_cost_amount: number | string;
      description: string;
      approval_status: string;
      customer_decided_at: string | null;
      created_at: string;
    }>;

    const pendingApproval = approvalRows.find(
      (a) => a.approval_status === 'pending'
    );
    const selectedApproval = pendingApproval ?? approvalRows[0] ?? null;

    const activeApproval: PublicApprovalDto | null = selectedApproval
      ? {
          id: selectedApproval.id,
          additional_cost_amount: Number(
            selectedApproval.additional_cost_amount
          ),
          description: selectedApproval.description,
          approval_status: ApprovalStatusSchema.parse(
            selectedApproval.approval_status
          ),
          customer_decided_at: normalizeOptionalTimestamp(
            selectedApproval.customer_decided_at
          ),
          created_at: normalizeIsoTimestamp(selectedApproval.created_at),
        }
      : null;

    const timeline: PublicTimelineEntryDto[] = (
      (logsResult.data ?? []) as Array<{
        new_status: string;
        changed_at_note: string | null;
        created_at: string;
      }>
    ).map((log) => ({
      status: TicketStatusSchema.parse(log.new_status),
      note: log.changed_at_note,
      created_at: normalizeIsoTimestamp(log.created_at),
    }));

    return {
      workshop_name: workshop.name,
      workshop_address: workshop.address,
      ticket_code: ticket.ticket_code,
      queue_date: ticket.queue_date,
      queue_number: ticket.queue_number,
      license_plate: ticket.license_plate,
      customer_name_initial: ticket.customer_name_initial,
      complaint: ticket.complaint,
      ticket_status: TicketStatusSchema.parse(ticket.ticket_status),
      ready_at: normalizeOptionalTimestamp(ticket.ready_at),
      picked_up_at: normalizeOptionalTimestamp(ticket.picked_up_at),
      items,
      active_approval: activeApproval,
      timeline,
    };
  }
}

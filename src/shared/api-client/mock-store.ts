import {
  AddTicketItemRequestSchema,
  CreateApprovalRequestSchema,
  CreateTicketRequestSchema,
  DecideApprovalRequestSchema,
  IndonesianPhoneE164Schema,
  PublicTicketDtoSchema,
  StaffLoginRequestSchema,
  UpdateTicketStatusRequestSchema,
  type AddTicketItemRequest,
  type ApprovalDto,
  type CreateApprovalRequest,
  type CreateApprovalResponseDto,
  type CreateTicketRequest,
  type CreateTicketResponseDto,
  type DecideApprovalRequest,
  type DecideApprovalResponseDto,
  type HealthCheckDto,
  type ListTicketsQuery,
  type ListTicketsResponseDto,
  type PublicTicketDto,
  type StaffLoginRequest,
  type StaffLogoutResponseDto,
  type StaffSessionDto,
  type StatusLogDto,
  type TicketBoardItemDto,
  type TicketDetailDto,
  type TicketItemDto,
  type TicketStatus,
  type UpdateTicketStatusRequest,
  type UpdateTicketStatusResponseDto,
} from '@/contracts';
import { ApiClientError } from './errors';

interface MockTicketEntity {
  id: string;
  workshop_id: string;
  workshop_name: string;
  workshop_address: string;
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
  idempotency_key: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  created_at: string;
  updated_at: string;
  items: TicketItemDto[];
  approvals: ApprovalDto[];
  timeline: StatusLogDto[];
}

const MOCK_WORKSHOP_ID = '11a8f0c2-1111-4111-8111-111111111111';
const MOCK_USER_ID = '2b1e94a0-2222-4222-8222-222222222222';
const MOCK_WORKSHOP_NAME = 'Bengkel Motor Mandiri';
const MOCK_WORKSHOP_ADDRESS = 'Jl. Contoh No. 12, Bandar Lampung';
const MOCK_APP_BASE_URL = 'https://servisroda.vercel.app';

const ALLOWED_MOCK_TRANSITIONS: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  ANTRE: ['DIKERJAKAN'],
  DIKERJAKAN: ['MENUNGGU_SPAREPART', 'MENUNGGU_APPROVAL_BIAYA', 'SELESAI'],
  MENUNGGU_SPAREPART: ['DIKERJAKAN'],
  MENUNGGU_APPROVAL_BIAYA: ['DIKERJAKAN'],
  SELESAI: ['DIAMBIL'],
  DIAMBIL: [],
  DIBATALKAN: [],
};

function normalizePlate(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toUpperCase();
}

function maskPlate(raw: string): string {
  const normalized = normalizePlate(raw);
  const tokens = normalized.split(' ').filter((t) => t.length > 0);
  if (tokens.length >= 3) {
    return `${tokens[0] ?? ''} **** ${tokens[tokens.length - 1] ?? ''}`;
  }
  if (tokens.length === 2) {
    return `${tokens[0] ?? ''} ****`;
  }
  const compact = /^([A-Z]{1,2})(\d+)([A-Z]*)$/.exec(normalized);
  if (compact) {
    const prefix = compact[1] ?? '';
    const suffix = compact[3] ?? '';
    return suffix ? `${prefix} **** ${suffix}` : `${prefix} ****`;
  }
  return `${normalized.slice(0, 2)} ****`;
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

function getTodayWibDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

function buildMockWaLink(ticket: MockTicketEntity): string {
  const trackingUrl = `${MOCK_APP_BASE_URL}/track/${ticket.tracking_token}`;
  const text = `Halo, tiket servis ${ticket.ticket_code} (Antrean #${ticket.queue_number}, ${ticket.license_plate}) berstatus ${ticket.ticket_status}. Pantau di: ${trackingUrl}`;
  return `https://wa.me/${ticket.customer_whatsapp}?text=${encodeURIComponent(text)}`;
}

function getAllowedNextStatusesForMock(ticket: MockTicketEntity): TicketStatus[] {
  const hasPending = ticket.approvals.some((a) => a.approval_status === 'pending');
  if (ticket.ticket_status === 'MENUNGGU_APPROVAL_BIAYA' && hasPending) {
    return [];
  }
  return [...ALLOWED_MOCK_TRANSITIONS[ticket.ticket_status]];
}

function createSeedTickets(): MockTicketEntity[] {
  const todayWib = getTodayWibDate();
  const compactDate = todayWib.replace(/-/g, '');
  return [
    {
      id: '8e1f7c22-0001-4000-8000-000000000001',
      workshop_id: MOCK_WORKSHOP_ID,
      workshop_name: MOCK_WORKSHOP_NAME,
      workshop_address: MOCK_WORKSHOP_ADDRESS,
      mechanic_id: null,
      ticket_code: `SR-${compactDate}-4821`,
      queue_date: todayWib,
      queue_number: 1,
      license_plate: 'BE 1234 AB',
      customer_whatsapp: '6281234567890',
      customer_name_initial: 'S.R.',
      complaint: 'Ganti oli dan cek rem depan bunyi',
      ticket_status: 'DIKERJAKAN',
      tracking_token: '9f84a2c0e71b4d1289ab0123cd45ef67',
      idempotency_key: null,
      ready_at: null,
      picked_up_at: null,
      created_at: '2026-11-27T08:15:00.000Z',
      updated_at: '2026-11-27T08:25:00.000Z',
      items: [
        {
          id: '7a111111-1111-4111-8111-111111111111',
          service_ticket_id: '8e1f7c22-0001-4000-8000-000000000001',
          item_name: 'Oli Mesin MPX2 0.8L',
          quantity: 1,
          price: 55000,
          created_at: '2026-11-27T08:22:00.000Z',
        },
      ],
      approvals: [],
      timeline: [
        {
          id: '6a111111-1111-4111-8111-111111111111',
          previous_status: null,
          new_status: 'ANTRE',
          changed_by: MOCK_USER_ID,
          changed_at_note: 'Tiket baru masuk antrean',
          created_at: '2026-11-27T08:15:00.000Z',
        },
        {
          id: '6a111111-1111-4111-8111-111111111112',
          previous_status: 'ANTRE',
          new_status: 'DIKERJAKAN',
          changed_by: MOCK_USER_ID,
          changed_at_note: 'Pekerjaan dimulai',
          created_at: '2026-11-27T08:25:00.000Z',
        },
      ],
    },
    {
      id: '8e1f7c22-0002-4000-8000-000000000002',
      workshop_id: MOCK_WORKSHOP_ID,
      workshop_name: MOCK_WORKSHOP_NAME,
      workshop_address: MOCK_WORKSHOP_ADDRESS,
      mechanic_id: null,
      ticket_code: `SR-${compactDate}-4822`,
      queue_date: todayWib,
      queue_number: 2,
      license_plate: 'BE 4321 CD',
      customer_whatsapp: '6281987654321',
      customer_name_initial: 'A.P.',
      complaint: 'Tarikan berat dan CVT bergetar',
      ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
      tracking_token: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d',
      idempotency_key: null,
      ready_at: null,
      picked_up_at: null,
      created_at: '2026-11-27T08:30:00.000Z',
      updated_at: '2026-11-27T08:45:00.000Z',
      items: [],
      approvals: [
        {
          id: '3c9a11d0-2222-4222-8222-222222222222',
          service_ticket_id: '8e1f7c22-0002-4000-8000-000000000002',
          additional_cost_amount: 85000,
          description: 'Roller CVT aus, perlu penggantian 1 set',
          approval_status: 'pending',
          customer_decided_at: null,
          created_at: '2026-11-27T08:45:00.000Z',
        },
      ],
      timeline: [
        {
          id: '6a222222-2222-4222-8222-222222222221',
          previous_status: null,
          new_status: 'ANTRE',
          changed_by: MOCK_USER_ID,
          changed_at_note: 'Tiket baru masuk antrean',
          created_at: '2026-11-27T08:30:00.000Z',
        },
        {
          id: '6a222222-2222-4222-8222-222222222222',
          previous_status: 'ANTRE',
          new_status: 'DIKERJAKAN',
          changed_by: MOCK_USER_ID,
          changed_at_note: 'Pekerjaan dimulai',
          created_at: '2026-11-27T08:35:00.000Z',
        },
        {
          id: '6a222222-2222-4222-8222-222222222223',
          previous_status: 'DIKERJAKAN',
          new_status: 'MENUNGGU_APPROVAL_BIAYA',
          changed_by: MOCK_USER_ID,
          changed_at_note: 'Menunggu persetujuan biaya tambahan',
          created_at: '2026-11-27T08:45:00.000Z',
        },
      ],
    },
  ];
}

let mockTickets: MockTicketEntity[] = createSeedTickets();
let mockCounter = 100;

function nextMockUuid(): string {
  mockCounter += 1;
  const hex = mockCounter.toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${hex}`;
}

export function resetMockApiStore(): void {
  mockTickets = createSeedTickets();
  mockCounter = 100;
}

export const mockStore = {
  async getHealth(): Promise<HealthCheckDto> {
    return {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  },

  async loginStaff(input: StaffLoginRequest): Promise<StaffSessionDto> {
    const parsed = StaffLoginRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Email atau password tidak valid.',
      });
    }
    return {
      user_id: MOCK_USER_ID,
      workshop_id: MOCK_WORKSHOP_ID,
      workshop_name: MOCK_WORKSHOP_NAME,
      role: 'mechanic',
    };
  },

  async logoutStaff(): Promise<StaffLogoutResponseDto> {
    return { logged_out: true };
  },

  async createTicket(
    input: CreateTicketRequest,
    idempotencyKey?: string
  ): Promise<CreateTicketResponseDto> {
    const parsed = CreateTicketRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Data tiket tidak valid.',
      });
    }

    const plate = normalizePlate(parsed.data.license_plate);
    const phone = normalizePhone(parsed.data.customer_whatsapp);
    const phoneCheck = IndonesianPhoneE164Schema.safeParse(phone);
    if (!phoneCheck.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Nomor WhatsApp harus valid.',
        fields: { customer_whatsapp: ['Format nomor WhatsApp tidak valid'] },
      });
    }

    if (idempotencyKey) {
      const existing = mockTickets.find((t) => t.idempotency_key === idempotencyKey);
      if (existing) {
        if (normalizePlate(existing.license_plate) !== plate) {
          throw new ApiClientError({
            code: 'IDEMPOTENCY_KEY_REUSED',
            message: 'X-Idempotency-Key sudah dipakai untuk plat nomor berbeda.',
          });
        }
        return {
          id: existing.id,
          ticket_code: existing.ticket_code,
          queue_date: existing.queue_date,
          queue_number: existing.queue_number,
          ticket_status: existing.ticket_status,
          license_plate: existing.license_plate,
          customer_name_initial: existing.customer_name_initial,
          complaint: existing.complaint,
          tracking_token: existing.tracking_token,
          tracking_url: `${MOCK_APP_BASE_URL}/track/${existing.tracking_token}`,
          wa_link: buildMockWaLink(existing),
          created_at: existing.created_at,
        };
      }
    }

    const todayWib = getTodayWibDate();
    const queueNumber =
      mockTickets
        .filter((t) => t.queue_date === todayWib)
        .reduce((max, t) => Math.max(max, t.queue_number), 0) + 1;
    const nowIso = new Date().toISOString();
    const id = nextMockUuid();
    const token = `mock${id.replace(/-/g, '').slice(0, 28)}`;
    const ticketCode = `SR-${todayWib.replace(/-/g, '')}-${String(
      4800 + mockCounter
    ).slice(-4)}`;

    const created: MockTicketEntity = {
      id,
      workshop_id: MOCK_WORKSHOP_ID,
      workshop_name: MOCK_WORKSHOP_NAME,
      workshop_address: MOCK_WORKSHOP_ADDRESS,
      mechanic_id: parsed.data.mechanic_id ?? null,
      ticket_code: ticketCode,
      queue_date: todayWib,
      queue_number: queueNumber,
      license_plate: plate,
      customer_whatsapp: phoneCheck.data,
      customer_name_initial: parsed.data.customer_name_initial ?? null,
      complaint: parsed.data.complaint,
      ticket_status: 'ANTRE',
      tracking_token: token,
      idempotency_key: idempotencyKey ?? null,
      ready_at: null,
      picked_up_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      items: [],
      approvals: [],
      timeline: [
        {
          id: nextMockUuid(),
          previous_status: null,
          new_status: 'ANTRE',
          changed_by: MOCK_USER_ID,
          changed_at_note: 'Tiket baru masuk antrean',
          created_at: nowIso,
        },
      ],
    };

    mockTickets.push(created);

    return {
      id: created.id,
      ticket_code: created.ticket_code,
      queue_date: created.queue_date,
      queue_number: created.queue_number,
      ticket_status: created.ticket_status,
      license_plate: created.license_plate,
      customer_name_initial: created.customer_name_initial,
      complaint: created.complaint,
      tracking_token: created.tracking_token,
      tracking_url: `${MOCK_APP_BASE_URL}/track/${created.tracking_token}`,
      wa_link: buildMockWaLink(created),
      created_at: created.created_at,
    };
  },

  async listTickets(query?: ListTicketsQuery): Promise<ListTicketsResponseDto> {
    const targetDate = query?.date?.trim() || getTodayWibDate();
    const filtered = mockTickets.filter((t) => {
      if (query?.status && t.ticket_status !== query.status) return false;
      if (t.queue_date !== targetDate) return false;
      if (
        query?.plate &&
        !normalizePlate(t.license_plate).includes(normalizePlate(query.plate))
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (a.queue_date !== b.queue_date) {
        return b.queue_date.localeCompare(a.queue_date);
      }
      return a.queue_number - b.queue_number;
    });
    const tickets: TicketBoardItemDto[] = sorted.map((t) => ({
      id: t.id,
      ticket_code: t.ticket_code,
      queue_date: t.queue_date,
      queue_number: t.queue_number,
      license_plate: t.license_plate,
      customer_name_initial: t.customer_name_initial,
      complaint: t.complaint,
      ticket_status: t.ticket_status,
      has_pending_approval: t.approvals.some((a) => a.approval_status === 'pending'),
      allowed_next_statuses: getAllowedNextStatusesForMock(t),
      wa_link: buildMockWaLink(t),
      updated_at: t.updated_at,
    }));

    return { tickets };
  },

  async getTicketDetail(ticketId: string): Promise<TicketDetailDto> {
    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket servis tidak ditemukan.',
      });
    }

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
      tracking_url: `${MOCK_APP_BASE_URL}/track/${ticket.tracking_token}`,
      wa_link: buildMockWaLink(ticket),
      has_pending_approval: ticket.approvals.some(
        (a) => a.approval_status === 'pending'
      ),
      allowed_next_statuses: getAllowedNextStatusesForMock(ticket),
      ready_at: ticket.ready_at,
      picked_up_at: ticket.picked_up_at,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      items: ticket.items,
      approvals: ticket.approvals,
      timeline: ticket.timeline,
    };
  },

  async updateTicketStatus(
    ticketId: string,
    input: UpdateTicketStatusRequest
  ): Promise<UpdateTicketStatusResponseDto> {
    const parsed = UpdateTicketStatusRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Payload pembaruan status tidak valid.',
      });
    }

    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket servis tidak ditemukan.',
      });
    }

    if (
      parsed.data.expected_current_status &&
      parsed.data.expected_current_status !== ticket.ticket_status
    ) {
      throw new ApiClientError({
        code: 'STALE_TICKET_STATE',
        message: `Status tiket sudah berubah menjadi ${ticket.ticket_status}.`,
      });
    }

    const hasPending = ticket.approvals.some((a) => a.approval_status === 'pending');
    if (
      ticket.ticket_status === 'MENUNGGU_APPROVAL_BIAYA' &&
      hasPending &&
      parsed.data.next_status !== 'MENUNGGU_APPROVAL_BIAYA'
    ) {
      throw new ApiClientError({
        code: 'PENDING_APPROVAL_UNRESOLVED',
        message: 'Persetujuan biaya pelanggan masih berstatus pending.',
      });
    }

    const allowed = getAllowedNextStatusesForMock(ticket);
    if (!allowed.includes(parsed.data.next_status)) {
      throw new ApiClientError({
        code: 'INVALID_STATUS_TRANSITION',
        message: `Transisi dari ${ticket.ticket_status} ke ${parsed.data.next_status} tidak diizinkan.`,
      });
    }

    const nowIso = new Date().toISOString();
    const prev = ticket.ticket_status;
    ticket.ticket_status = parsed.data.next_status;
    ticket.updated_at = nowIso;
    if (parsed.data.next_status === 'SELESAI' && !ticket.ready_at) {
      ticket.ready_at = nowIso;
    }
    if (parsed.data.next_status === 'DIAMBIL' && !ticket.picked_up_at) {
      ticket.picked_up_at = nowIso;
    }

    ticket.timeline.push({
      id: nextMockUuid(),
      previous_status: prev,
      new_status: parsed.data.next_status,
      changed_by: MOCK_USER_ID,
      changed_at_note: parsed.data.note ?? null,
      created_at: nowIso,
    });

    return {
      id: ticket.id,
      ticket_code: ticket.ticket_code,
      queue_date: ticket.queue_date,
      queue_number: ticket.queue_number,
      license_plate: ticket.license_plate,
      customer_name_initial: ticket.customer_name_initial,
      complaint: ticket.complaint,
      ticket_status: ticket.ticket_status,
      has_pending_approval: hasPending,
      allowed_next_statuses: getAllowedNextStatusesForMock(ticket),
      wa_link: buildMockWaLink(ticket),
      ready_at: ticket.ready_at,
      picked_up_at: ticket.picked_up_at,
      updated_at: ticket.updated_at,
    };
  },

  async addTicketItem(
    ticketId: string,
    input: AddTicketItemRequest
  ): Promise<TicketItemDto> {
    const parsed = AddTicketItemRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Data item servis tidak valid.',
      });
    }

    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket servis tidak ditemukan.',
      });
    }

    if (
      ticket.ticket_status === 'SELESAI' ||
      ticket.ticket_status === 'DIAMBIL' ||
      ticket.ticket_status === 'DIBATALKAN'
    ) {
      throw new ApiClientError({
        code: 'TICKET_LOCKED',
        message: `Tiket berstatus ${ticket.ticket_status} sudah terkunci.`,
      });
    }

    const item: TicketItemDto = {
      id: nextMockUuid(),
      service_ticket_id: ticket.id,
      item_name: parsed.data.item_name,
      quantity: parsed.data.quantity,
      price: parsed.data.price,
      created_at: new Date().toISOString(),
    };
    ticket.items.push(item);
    return item;
  },

  async createApproval(
    ticketId: string,
    input: CreateApprovalRequest
  ): Promise<CreateApprovalResponseDto> {
    const parsed = CreateApprovalRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Data persetujuan biaya tidak valid.',
      });
    }

    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket servis tidak ditemukan.',
      });
    }

    if (ticket.approvals.some((a) => a.approval_status === 'pending')) {
      throw new ApiClientError({
        code: 'PENDING_APPROVAL_EXISTS',
        message: 'Masih ada persetujuan biaya berstatus pending pada tiket ini.',
      });
    }

    if (ticket.ticket_status !== 'DIKERJAKAN') {
      throw new ApiClientError({
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Persetujuan biaya hanya dapat diajukan saat status DIKERJAKAN.',
      });
    }

    const nowIso = new Date().toISOString();
    const approval: ApprovalDto = {
      id: nextMockUuid(),
      service_ticket_id: ticket.id,
      additional_cost_amount: parsed.data.additional_cost_amount,
      description: parsed.data.description,
      approval_status: 'pending',
      customer_decided_at: null,
      created_at: nowIso,
    };

    ticket.approvals.push(approval);
    ticket.ticket_status = 'MENUNGGU_APPROVAL_BIAYA';
    ticket.updated_at = nowIso;
    ticket.timeline.push({
      id: nextMockUuid(),
      previous_status: 'DIKERJAKAN',
      new_status: 'MENUNGGU_APPROVAL_BIAYA',
      changed_by: MOCK_USER_ID,
      changed_at_note: 'Menunggu persetujuan biaya tambahan',
      created_at: nowIso,
    });

    const approvalUrl = `${MOCK_APP_BASE_URL}/track/${ticket.tracking_token}#approval`;
    return {
      approval,
      ticket_status: 'MENUNGGU_APPROVAL_BIAYA',
      approval_url: approvalUrl,
      wa_link: `https://wa.me/${ticket.customer_whatsapp}?text=${encodeURIComponent(
        `Persetujuan biaya tambahan Rp${approval.additional_cost_amount}: ${approvalUrl}`
      )}`,
    };
  },

  async getPublicTrack(token: string): Promise<PublicTicketDto> {
    const ticket = mockTickets.find((t) => t.tracking_token === token);
    if (!ticket) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket tidak ditemukan, periksa ulang tautan WhatsApp Anda.',
      });
    }

    const latestApproval =
      ticket.approvals.find((a) => a.approval_status === 'pending') ??
      ticket.approvals[ticket.approvals.length - 1] ??
      null;

    return PublicTicketDtoSchema.parse({
      workshop_name: ticket.workshop_name,
      workshop_address: ticket.workshop_address,
      ticket_code: ticket.ticket_code,
      queue_date: ticket.queue_date,
      queue_number: ticket.queue_number,
      license_plate_masked: maskPlate(ticket.license_plate),
      customer_name_initial: ticket.customer_name_initial,
      complaint: ticket.complaint,
      ticket_status: ticket.ticket_status,
      ready_at: ticket.ready_at,
      picked_up_at: ticket.picked_up_at,
      items: ticket.items.map((item) => ({
        id: item.id,
        item_name: item.item_name,
        quantity: item.quantity,
        price: item.price,
      })),
      active_approval: latestApproval
        ? {
            id: latestApproval.id,
            additional_cost_amount: latestApproval.additional_cost_amount,
            description: latestApproval.description,
            approval_status: latestApproval.approval_status,
            customer_decided_at: latestApproval.customer_decided_at,
            created_at: latestApproval.created_at,
          }
        : null,
      timeline: ticket.timeline.map((entry) => ({
        status: entry.new_status,
        note: entry.changed_at_note,
        created_at: entry.created_at,
      })),
    });
  },

  async decideApproval(
    token: string,
    approvalId: string,
    input: DecideApprovalRequest
  ): Promise<DecideApprovalResponseDto> {
    const parsed = DecideApprovalRequestSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiClientError({
        code: 'VALIDATION_ERROR',
        message: 'Keputusan persetujuan biaya tidak valid.',
      });
    }

    const ticket = mockTickets.find((t) => t.tracking_token === token);
    if (!ticket) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket atau persetujuan tidak ditemukan.',
      });
    }

    const approval = ticket.approvals.find((a) => a.id === approvalId);
    if (!approval) {
      throw new ApiClientError({
        code: 'NOT_FOUND',
        message: 'Tiket atau persetujuan tidak ditemukan.',
      });
    }

    if (approval.approval_status !== 'pending') {
      throw new ApiClientError({
        code: 'APPROVAL_ALREADY_DECIDED',
        message: 'Persetujuan biaya ini sudah pernah diputuskan sebelumnya.',
      });
    }

    const nowIso = new Date().toISOString();
    approval.approval_status = parsed.data.decision;
    approval.customer_decided_at = nowIso;
    ticket.ticket_status = 'DIKERJAKAN';
    ticket.updated_at = nowIso;
    ticket.timeline.push({
      id: nextMockUuid(),
      previous_status: 'MENUNGGU_APPROVAL_BIAYA',
      new_status: 'DIKERJAKAN',
      changed_by: 'customer',
      changed_at_note:
        parsed.data.decision === 'approved'
          ? `Pelanggan menyetujui biaya tambahan Rp${approval.additional_cost_amount}`
          : `Pelanggan menolak biaya tambahan Rp${approval.additional_cost_amount}`,
      created_at: nowIso,
    });

    return {
      approval_id: approval.id,
      approval_status: parsed.data.decision,
      customer_decided_at: nowIso,
      ticket_status: 'DIKERJAKAN',
    };
  },
};

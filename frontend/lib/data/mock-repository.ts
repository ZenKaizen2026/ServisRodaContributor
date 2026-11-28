import {
  REJECTION_BEHAVIOR,
  getAllowedMechanicNextStatuses,
  getTicketStatusAfterApprovalDecision,
} from "@/lib/constants/ticket-state";
import { formatLicensePlate, maskLicensePlate } from "@/lib/utils/formatters";
import { normalizeWaNumber } from "@/lib/utils/wa-links";
import type { CostApproval, ServiceTicket, StatusLog, TicketStatus } from "@/types/database";
import type {
  BoardTicketRecord,
  CreateTicketInput,
  PublicTrackerTicket,
  RealtimeConnectionState,
  RequestCostApprovalInput,
  SubmitCostApprovalInput,
  SubscribeScope,
  TicketRepository,
  UpdateTicketStatusInput,
} from "./ticket-repository";

const STORAGE_KEY = "servisroda_mock_db_v1";
const SAME_TAB_EVENT = "servisroda:mock-db-updated";

export const DEMO_WORKSHOP_ID =
  process.env.NEXT_PUBLIC_DEMO_WORKSHOP_ID || "11111111-1111-1111-1111-111111111111";
export const DEMO_MECHANIC_ID =
  process.env.NEXT_PUBLIC_DEMO_MECHANIC_ID || "22222222-2222-2222-2222-222222222222";
export const DEMO_WORKSHOP_NAME =
  process.env.NEXT_PUBLIC_DEMO_WORKSHOP_NAME || "Bengkel Contoh Jaya (Data Demo Sintetis)";

export const DEMO_TRACKING_TOKENS = {
  antre: "demo-token-antre-001",
  dikerjakan: "demo-token-dikerjakan-002",
  approvalPending: "demo-token-approval-004",
  selesai: "demo-token-selesai-005",
} as const;

interface MockDbState {
  version: 1;
  tickets: ServiceTicket[];
  approvals: CostApproval[];
  logs: StatusLog[];
}

function createUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatDateYmdWib(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "11";
  const day = parts.find((p) => p.type === "day")?.value ?? "28";
  return `${year}${month}${day}`;
}

function createSeedState(): MockDbState {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
  const ymd = formatDateYmdWib(new Date(now));

  // DATA DEMO SINTETIS — bukan data pelanggan nyata.
  const tickets: ServiceTicket[] = [
    {
      id: "33333333-3333-4333-8333-333333333301",
      workshop_id: DEMO_WORKSHOP_ID,
      mechanic_id: DEMO_MECHANIC_ID,
      ticket_code: `SR-${ymd}-0001`,
      license_plate: "B 1234 ABC",
      customer_whatsapp: "6281200000001",
      customer_name_initial: "S. R. (Sintetis)",
      complaint: "[Demo] Service rutin dan ganti oli mesin",
      ticket_status: "ANTRE",
      queue_number: 1,
      tracking_token: DEMO_TRACKING_TOKENS.antre,
      additional_cost_amount: null,
      additional_cost_description: null,
      created_at: minsAgo(45),
      updated_at: minsAgo(45),
      ready_at: null,
      picked_up_at: null,
    },
    {
      id: "33333333-3333-4333-8333-333333333302",
      workshop_id: DEMO_WORKSHOP_ID,
      mechanic_id: DEMO_MECHANIC_ID,
      ticket_code: `SR-${ymd}-0002`,
      license_plate: "BE 5678 DEF",
      customer_whatsapp: "6281200000002",
      customer_name_initial: "A. P. (Sintetis)",
      complaint: "[Demo] Cek tarikan CVT dan rem depan bunyi",
      ticket_status: "DIKERJAKAN",
      queue_number: 2,
      tracking_token: DEMO_TRACKING_TOKENS.dikerjakan,
      additional_cost_amount: null,
      additional_cost_description: null,
      created_at: minsAgo(70),
      updated_at: minsAgo(25),
      ready_at: null,
      picked_up_at: null,
    },
    {
      id: "33333333-3333-4333-8333-333333333303",
      workshop_id: DEMO_WORKSHOP_ID,
      mechanic_id: DEMO_MECHANIC_ID,
      ticket_code: `SR-${ymd}-0003`,
      license_plate: "D 9012 GHI",
      customer_whatsapp: "6281200000003",
      customer_name_initial: "R. H. (Sintetis)",
      complaint: "[Demo] Ganti rantai dan gir set belakang",
      ticket_status: "MENUNGGU_SPAREPART",
      queue_number: 3,
      tracking_token: "demo-token-sparepart-003",
      additional_cost_amount: null,
      additional_cost_description: null,
      created_at: minsAgo(110),
      updated_at: minsAgo(35),
      ready_at: null,
      picked_up_at: null,
    },
    {
      id: "33333333-3333-4333-8333-333333333304",
      workshop_id: DEMO_WORKSHOP_ID,
      mechanic_id: DEMO_MECHANIC_ID,
      ticket_code: `SR-${ymd}-0004`,
      license_plate: "B 4321 XYZ",
      customer_whatsapp: "6281200000004",
      customer_name_initial: "M. K. (Sintetis)",
      complaint: "[Demo] Service berkala & cek pengereman",
      ticket_status: "MENUNGGU_APPROVAL_BIAYA",
      queue_number: 4,
      tracking_token: DEMO_TRACKING_TOKENS.approvalPending,
      additional_cost_amount: "150000",
      additional_cost_description: "Kampas rem depan & minyak rem perlu diganti",
      created_at: minsAgo(90),
      updated_at: minsAgo(15),
      ready_at: null,
      picked_up_at: null,
    },
    {
      id: "33333333-3333-4333-8333-333333333305",
      workshop_id: DEMO_WORKSHOP_ID,
      mechanic_id: DEMO_MECHANIC_ID,
      ticket_code: `SR-${ymd}-0005`,
      license_plate: "B 8765 JKL",
      customer_whatsapp: "6281200000005",
      customer_name_initial: "D. W. (Sintetis)",
      complaint: "[Demo] Ganti ban belakang tubeless",
      ticket_status: "SELESAI",
      queue_number: 5,
      tracking_token: DEMO_TRACKING_TOKENS.selesai,
      additional_cost_amount: null,
      additional_cost_description: null,
      created_at: minsAgo(140),
      updated_at: minsAgo(10),
      ready_at: minsAgo(10),
      picked_up_at: null,
    },
    {
      id: "33333333-3333-4333-8333-333333333306",
      workshop_id: DEMO_WORKSHOP_ID,
      mechanic_id: DEMO_MECHANIC_ID,
      ticket_code: `SR-${ymd}-0006`,
      license_plate: "BE 2468 MNO",
      customer_whatsapp: "6281200000006",
      customer_name_initial: "N. S. (Sintetis)",
      complaint: "[Demo] Ganti aki & setel karburator",
      ticket_status: "DIAMBIL",
      queue_number: 6,
      tracking_token: "demo-token-diambil-006",
      additional_cost_amount: null,
      additional_cost_description: null,
      created_at: minsAgo(200),
      updated_at: minsAgo(5),
      ready_at: minsAgo(30),
      picked_up_at: minsAgo(5),
    },
  ];

  const approvals: CostApproval[] = [
    {
      id: "44444444-4444-4444-8444-444444444404",
      service_ticket_id: "33333333-3333-4333-8333-333333333304",
      additional_cost_amount: 150000,
      description: "Kampas rem depan aus parah & minyak rem perlu diganti",
      approval_status: "pending",
      customer_decided_at: null,
      created_at: minsAgo(15),
    },
  ];

  const logs: StatusLog[] = [
    {
      id: "55555555-5555-4555-8555-555555555501",
      service_ticket_id: "33333333-3333-4333-8333-333333333301",
      previous_status: null,
      new_status: "ANTRE",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Tiket baru masuk antrean",
      created_at: minsAgo(45),
    },
    {
      id: "55555555-5555-4555-8555-555555555502",
      service_ticket_id: "33333333-3333-4333-8333-333333333302",
      previous_status: null,
      new_status: "ANTRE",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Tiket baru masuk antrean",
      created_at: minsAgo(70),
    },
    {
      id: "55555555-5555-4555-8555-555555555503",
      service_ticket_id: "33333333-3333-4333-8333-333333333302",
      previous_status: "ANTRE",
      new_status: "DIKERJAKAN",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Pekerjaan dimulai",
      created_at: minsAgo(25),
    },
    {
      id: "55555555-5555-4555-8555-555555555504",
      service_ticket_id: "33333333-3333-4333-8333-333333333304",
      previous_status: null,
      new_status: "ANTRE",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Tiket baru masuk antrean",
      created_at: minsAgo(90),
    },
    {
      id: "55555555-5555-4555-8555-555555555505",
      service_ticket_id: "33333333-3333-4333-8333-333333333304",
      previous_status: "ANTRE",
      new_status: "DIKERJAKAN",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Pekerjaan dimulai",
      created_at: minsAgo(40),
    },
    {
      id: "55555555-5555-4555-8555-555555555506",
      service_ticket_id: "33333333-3333-4333-8333-333333333304",
      previous_status: "DIKERJAKAN",
      new_status: "MENUNGGU_APPROVAL_BIAYA",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Menunggu persetujuan biaya tambahan",
      created_at: minsAgo(15),
    },
    {
      id: "55555555-5555-4555-8555-555555555507",
      service_ticket_id: "33333333-3333-4333-8333-333333333305",
      previous_status: null,
      new_status: "ANTRE",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Tiket baru masuk antrean",
      created_at: minsAgo(140),
    },
    {
      id: "55555555-5555-4555-8555-555555555508",
      service_ticket_id: "33333333-3333-4333-8333-333333333305",
      previous_status: "ANTRE",
      new_status: "DIKERJAKAN",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Pekerjaan dimulai",
      created_at: minsAgo(80),
    },
    {
      id: "55555555-5555-4555-8555-555555555509",
      service_ticket_id: "33333333-3333-4333-8333-333333333305",
      previous_status: "DIKERJAKAN",
      new_status: "SELESAI",
      changed_by: DEMO_MECHANIC_ID,
      changed_at_note: "Pekerjaan selesai",
      created_at: minsAgo(10),
    },
  ];

  return { version: 1, tickets, approvals, logs };
}

let memoryFallbackState: MockDbState | null = null;

function readDb(): MockDbState {
  if (typeof window === "undefined") {
    if (!memoryFallbackState) {
      memoryFallbackState = createSeedState();
    }
    return memoryFallbackState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as MockDbState;
    if (!parsed || !Array.isArray(parsed.tickets)) {
      const seed = createSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    if (!memoryFallbackState) {
      memoryFallbackState = createSeedState();
    }
    return memoryFallbackState;
  }
}

function writeDb(state: MockDbState): void {
  memoryFallbackState = state;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      window.dispatchEvent(new CustomEvent(SAME_TAB_EVENT));
    } catch {
      // Fallback in-memory sudah ter-update jika localStorage penuh/diblokir.
    }
  }
}

function getLatestApproval(approvals: CostApproval[]): CostApproval | null {
  if (approvals.length === 0) return null;
  return [...approvals].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )[0] ?? null;
}

function computeEstimatedFinish(ticket: ServiceTicket): string | null {
  if (ticket.ticket_status === "SELESAI" || ticket.ticket_status === "DIAMBIL") {
    return ticket.ready_at;
  }
  const baseMs = new Date(ticket.created_at).getTime();
  if (Number.isNaN(baseMs)) return null;
  return new Date(baseMs + 90 * 60_000).toISOString();
}

/**
 * Fallback koneksi sederhana saat offline:
 * Penyelarasan antrean offline lokal berstatus [PLANNED / SEMIFINAL-FINAL] di MODUL 2,
 * sehingga aksi tulis saat offline langsung ditolak dengan pesan yang jelas.
 */
function assertOnlineForWrite(): void {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error(
      "Koneksi terputus. Perubahan data ditolak saat offline; hubungkan kembali jaringan lalu coba lagi."
    );
  }
}

export const mockRepository: TicketRepository = {
  async listTickets(workshopId: string): Promise<BoardTicketRecord[]> {
    const db = readDb();
    return db.tickets
      .filter((t) => t.workshop_id === workshopId)
      .sort((a, b) => a.queue_number - b.queue_number)
      .map((ticket) => {
        const ticketApprovals = db.approvals
          .filter((a) => a.service_ticket_id === ticket.id)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const ticketLogs = db.logs
          .filter((l) => l.service_ticket_id === ticket.id)
          .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

        return {
          ...ticket,
          cost_approvals: ticketApprovals,
          latest_approval: getLatestApproval(ticketApprovals),
          status_logs: ticketLogs,
        };
      });
  },

  async getTicketByToken(token: string): Promise<PublicTrackerTicket | null> {
    const db = readDb();
    const ticket = db.tickets.find((t) => t.tracking_token === token);
    if (!ticket) return null;

    const approvals = db.approvals
      .filter((a) => a.service_ticket_id === ticket.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const logs = db.logs
      .filter((l) => l.service_ticket_id === ticket.id)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    return {
      id: ticket.id,
      workshop_id: ticket.workshop_id,
      workshop_name: DEMO_WORKSHOP_NAME,
      workshop_address: "Jl. Contoh No. 123, Bandar Lampung (Data Demo)",
      ticket_code: ticket.ticket_code,
      license_plate: ticket.license_plate,
      license_plate_masked: maskLicensePlate(ticket.license_plate),
      customer_name_initial: ticket.customer_name_initial,
      complaint: ticket.complaint,
      ticket_status: ticket.ticket_status,
      queue_number: ticket.queue_number,
      tracking_token: ticket.tracking_token,
      estimated_finish_at: computeEstimatedFinish(ticket),
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      ready_at: ticket.ready_at,
      picked_up_at: ticket.picked_up_at,
      cost_approvals: approvals,
      active_approval: getLatestApproval(approvals),
      status_logs: logs,
    };
  },

  async createTicket(input: CreateTicketInput): Promise<ServiceTicket> {
    assertOnlineForWrite();
    const db = readDb();
    const nowIso = new Date().toISOString();
    const ymd = formatDateYmdWib(new Date());
    const workshopTickets = db.tickets.filter((t) => t.workshop_id === input.workshop_id);
    const nextQueue =
      workshopTickets.reduce((max, t) => Math.max(max, t.queue_number), 0) + 1;

    const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const ticketCode = `SR-${ymd}-${randomSuffix}`;
    const trackingToken = createUuid().replace(/-/g, "").slice(0, 22);

    const newTicket: ServiceTicket = {
      id: createUuid(),
      workshop_id: input.workshop_id,
      mechanic_id: input.mechanic_id,
      ticket_code: ticketCode,
      license_plate: formatLicensePlate(input.license_plate),
      customer_whatsapp: normalizeWaNumber(input.customer_whatsapp),
      customer_name_initial: input.customer_name_initial?.trim() || null,
      complaint: input.complaint.trim(),
      ticket_status: "ANTRE",
      queue_number: nextQueue,
      tracking_token: trackingToken,
      additional_cost_amount: null,
      additional_cost_description: null,
      created_at: nowIso,
      updated_at: nowIso,
      ready_at: null,
      picked_up_at: null,
    };

    const initialLog: StatusLog = {
      id: createUuid(),
      service_ticket_id: newTicket.id,
      previous_status: null,
      new_status: "ANTRE",
      changed_by: input.mechanic_id,
      changed_at_note: "Tiket baru masuk antrean",
      created_at: nowIso,
    };

    writeDb({
      ...db,
      tickets: [...db.tickets, newTicket],
      logs: [...db.logs, initialLog],
    });

    return newTicket;
  },

  async updateStatus(input: UpdateTicketStatusInput): Promise<ServiceTicket> {
    assertOnlineForWrite();
    const db = readDb();
    const target = db.tickets.find((t) => t.id === input.ticket_id);
    if (!target) {
      throw new Error("Tiket tidak ditemukan.");
    }

    const latestApproval = getLatestApproval(
      db.approvals.filter((a) => a.service_ticket_id === target.id)
    );
    const allowed = getAllowedMechanicNextStatuses(
      target.ticket_status,
      latestApproval?.approval_status ?? null,
      REJECTION_BEHAVIOR
    );

    if (!allowed.includes(input.next_status)) {
      throw new Error(
        `Transisi status tidak diizinkan dari ${target.ticket_status} ke ${input.next_status}.`
      );
    }

    const nowIso = new Date().toISOString();
    const updatedTicket: ServiceTicket = {
      ...target,
      ticket_status: input.next_status,
      updated_at: nowIso,
      ready_at: input.next_status === "SELESAI" ? nowIso : target.ready_at,
      picked_up_at: input.next_status === "DIAMBIL" ? nowIso : target.picked_up_at,
    };

    const logEntry: StatusLog = {
      id: createUuid(),
      service_ticket_id: target.id,
      previous_status: target.ticket_status,
      new_status: input.next_status,
      changed_by: input.changed_by,
      changed_at_note: input.note?.trim() || `Status diubah ke ${input.next_status}`,
      created_at: nowIso,
    };

    writeDb({
      ...db,
      tickets: db.tickets.map((t) => (t.id === target.id ? updatedTicket : t)),
      logs: [...db.logs, logEntry],
    });

    return updatedTicket;
  },

  async requestCostApproval(
    input: RequestCostApprovalInput
  ): Promise<{ ticket: ServiceTicket; approval: CostApproval }> {
    assertOnlineForWrite();
    const db = readDb();
    const target = db.tickets.find((t) => t.id === input.service_ticket_id);
    if (!target) {
      throw new Error("Tiket tidak ditemukan.");
    }

    if (target.ticket_status !== "DIKERJAKAN") {
      throw new Error(
        "Pengajuan biaya tambahan hanya dapat dilakukan saat tiket berstatus DIKERJAKAN."
      );
    }

    const hasPending = db.approvals.some(
      (a) => a.service_ticket_id === target.id && a.approval_status === "pending"
    );
    if (hasPending) {
      throw new Error("Masih ada pengajuan biaya yang menunggu keputusan pelanggan.");
    }

    const nowIso = new Date().toISOString();
    const approval: CostApproval = {
      id: createUuid(),
      service_ticket_id: target.id,
      additional_cost_amount: input.additional_cost_amount,
      description: input.description.trim(),
      approval_status: "pending",
      customer_decided_at: null,
      created_at: nowIso,
    };

    const updatedTicket: ServiceTicket = {
      ...target,
      ticket_status: "MENUNGGU_APPROVAL_BIAYA",
      additional_cost_amount: String(input.additional_cost_amount),
      additional_cost_description: input.description.trim(),
      updated_at: nowIso,
    };

    const logEntry: StatusLog = {
      id: createUuid(),
      service_ticket_id: target.id,
      previous_status: target.ticket_status,
      new_status: "MENUNGGU_APPROVAL_BIAYA",
      changed_by: target.mechanic_id,
      changed_at_note: `Mengajukan biaya tambahan: ${input.description.trim()}`,
      created_at: nowIso,
    };

    writeDb({
      ...db,
      tickets: db.tickets.map((t) => (t.id === target.id ? updatedTicket : t)),
      approvals: [...db.approvals, approval],
      logs: [...db.logs, logEntry],
    });

    return { ticket: updatedTicket, approval };
  },

  async submitCostApproval(
    input: SubmitCostApprovalInput
  ): Promise<{ ticket: ServiceTicket; approval: CostApproval }> {
    assertOnlineForWrite();
    const db = readDb();
    const target = db.tickets.find(
      (t) =>
        t.id === input.service_ticket_id &&
        t.tracking_token === input.tracking_token
    );
    if (!target) {
      throw new Error("Tiket atau token pelacakan tidak cocok.");
    }

    const approval = db.approvals.find(
      (a) => a.id === input.approval_id && a.service_ticket_id === target.id
    );
    if (!approval) {
      throw new Error("Permintaan persetujuan biaya tidak ditemukan.");
    }

    if (approval.approval_status !== "pending") {
      throw new Error("Keputusan biaya sudah pernah tercatat dan tidak dapat diubah.");
    }

    const nowIso = new Date().toISOString();
    const nextTicketStatus: TicketStatus = getTicketStatusAfterApprovalDecision(
      input.decision,
      REJECTION_BEHAVIOR
    );

    const updatedApproval: CostApproval = {
      ...approval,
      approval_status: input.decision,
      customer_decided_at: nowIso,
    };

    const updatedTicket: ServiceTicket = {
      ...target,
      ticket_status: nextTicketStatus,
      updated_at: nowIso,
    };

    const noteText =
      input.decision === "approved"
        ? "Pelanggan menyetujui biaya tambahan"
        : REJECTION_BEHAVIOR === "RETURN_TO_DIKERJAKAN"
          ? "Pelanggan menolak biaya tambahan; tiket kembali ke DIKERJAKAN"
          : "Pelanggan menolak biaya tambahan; menunggu mekanik";

    const logEntry: StatusLog = {
      id: createUuid(),
      service_ticket_id: target.id,
      previous_status: target.ticket_status,
      new_status: nextTicketStatus,
      changed_by: "customer",
      changed_at_note: noteText,
      created_at: nowIso,
    };

    writeDb({
      ...db,
      tickets: db.tickets.map((t) => (t.id === target.id ? updatedTicket : t)),
      approvals: db.approvals.map((a) => (a.id === approval.id ? updatedApproval : a)),
      logs: [...db.logs, logEntry],
    });

    return { ticket: updatedTicket, approval: updatedApproval };
  },

  subscribe(
    _scope: SubscribeScope,
    onChange: () => void,
    onConnectionChange?: (state: RealtimeConnectionState) => void
  ): () => void {
    void _scope;
    if (typeof window === "undefined") {
      return () => {};
    }

    onConnectionChange?.(
      typeof navigator !== "undefined" && !navigator.onLine ? "DISCONNECTED" : "SUBSCRIBED"
    );

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        onChange();
      }
    };

    const handleSameTab = () => {
      onChange();
    };

    const handleOnline = () => {
      onConnectionChange?.("SUBSCRIBED");
      onChange();
    };

    const handleOffline = () => {
      onConnectionChange?.("DISCONNECTED");
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SAME_TAB_EVENT, handleSameTab);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SAME_TAB_EVENT, handleSameTab);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  },

  async resetDemoData(): Promise<void> {
    const freshSeed = createSeedState();
    writeDb(freshSeed);
  },
};

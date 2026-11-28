import type { ApprovalStatus, CostApproval, ServiceTicket, StatusLog, TicketStatus } from "@/types/database";

export type RealtimeConnectionState = "SUBSCRIBED" | "CONNECTING" | "DISCONNECTED";

export interface BoardTicketRecord extends ServiceTicket {
  cost_approvals: CostApproval[];
  latest_approval: CostApproval | null;
  status_logs: StatusLog[];
}

/**
 * Data yang aman untuk halaman pelanggan (/track/[token]):
 * Secara sengaja tidak menyertakan customer_whatsapp demi privasi.
 */
export interface PublicTrackerTicket {
  id: string;
  workshop_id: string;
  workshop_name: string;
  workshop_address: string | null;
  ticket_code: string;
  license_plate: string;
  license_plate_masked: string;
  customer_name_initial: string | null;
  complaint: string;
  ticket_status: TicketStatus;
  queue_number: number;
  tracking_token: string;
  estimated_finish_at: string | null;
  created_at: string;
  updated_at: string;
  ready_at: string | null;
  picked_up_at: string | null;
  cost_approvals: CostApproval[];
  active_approval: CostApproval | null;
  status_logs: StatusLog[];
}

export interface CreateTicketInput {
  workshop_id: string;
  mechanic_id: string;
  license_plate: string;
  customer_whatsapp: string;
  customer_name_initial?: string | null;
  complaint: string;
}

export interface UpdateTicketStatusInput {
  ticket_id: string;
  next_status: TicketStatus;
  changed_by: string;
  note?: string;
}

export interface RequestCostApprovalInput {
  service_ticket_id: string;
  additional_cost_amount: number;
  description: string;
}

export interface SubmitCostApprovalInput {
  tracking_token: string;
  service_ticket_id: string;
  approval_id: string;
  decision: Exclude<ApprovalStatus, "pending">;
}

export type SubscribeScope =
  | { type: "workshop"; workshopId: string }
  | { type: "token"; token: string };

export interface TicketRepository {
  listTickets(workshopId: string): Promise<BoardTicketRecord[]>;
  getTicketByToken(token: string): Promise<PublicTrackerTicket | null>;
  createTicket(input: CreateTicketInput): Promise<ServiceTicket>;
  updateStatus(input: UpdateTicketStatusInput): Promise<ServiceTicket>;
  requestCostApproval(
    input: RequestCostApprovalInput
  ): Promise<{ ticket: ServiceTicket; approval: CostApproval }>;
  submitCostApproval(
    input: SubmitCostApprovalInput
  ): Promise<{ ticket: ServiceTicket; approval: CostApproval }>;
  subscribe(
    scope: SubscribeScope,
    onChange: () => void,
    onConnectionChange?: (state: RealtimeConnectionState) => void
  ): () => void;
  resetDemoData?: () => Promise<void>;
}

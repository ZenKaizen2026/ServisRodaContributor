// DRAF LOKAL - sepakati dengan backend sebelum push

export type TicketStatus =
  | "ANTRE"
  | "DIKERJAKAN"
  | "MENUNGGU_SPAREPART"
  | "MENUNGGU_APPROVAL_BIAYA"
  | "SELESAI"
  | "DIAMBIL"
  | "DIBATALKAN";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface Workshop {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  whatsapp_number: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Mechanic {
  id: string;
  workshop_id: string;
  name: string;
  phone: string | null;
  whatsapp_number: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceTicket {
  id: string;
  workshop_id: string;
  mechanic_id: string;
  ticket_code: string;
  license_plate: string;
  customer_whatsapp: string;
  customer_name_initial: string | null;
  complaint: string;
  ticket_status: TicketStatus;
  queue_number: number;
  tracking_token: string;
  additional_cost_amount: string | null;
  additional_cost_description: string | null;
  created_at: string;
  updated_at: string;
  ready_at: string | null;
  picked_up_at: string | null;
}

export interface TicketItem {
  id: string;
  service_ticket_id: string;
  item_name: string;
  quantity: number;
  price: number;
  created_at: string;
}

export interface CostApproval {
  id: string;
  service_ticket_id: string;
  additional_cost_amount: number;
  description: string;
  approval_status: ApprovalStatus;
  customer_decided_at: string | null;
  created_at: string;
}

export interface StatusLog {
  id: string;
  service_ticket_id: string;
  previous_status: TicketStatus | null;
  new_status: TicketStatus;
  changed_by: string;
  changed_at_note: string | null;
  created_at: string;
}

export interface ServiceReminder {
  id: string;
  service_ticket_id: string;
  reminder_type: string;
  scheduled_at: string;
  is_sent: boolean;
  created_at: string;
}

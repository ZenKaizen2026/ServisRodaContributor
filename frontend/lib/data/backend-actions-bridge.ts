import type {
  CreateTicketInput,
  RequestCostApprovalInput,
  SubmitCostApprovalInput,
  UpdateTicketStatusInput,
} from "./ticket-repository";
import type { CostApproval, ServiceTicket } from "@/types/database";

/**
 * Pembungkus tunggal untuk operasi tulis ke Server Actions milik backend (Sulis).
 * JANGAN menulis ulang lib/actions/ di repo frontend lokal ini.
 * TODO: Hubungkan fungsi-fungsi di bawah ke `@/lib/actions/*` ketika integrasi backend disepakati.
 */
export async function invokeCreateTicketAction(
  _input: CreateTicketInput
): Promise<ServiceTicket> {
  void _input;
  throw new Error(
    "TODO: Operasi tulis createTicket melalui Server Action backend (lib/actions/create-ticket) belum terhubung. Gunakan NEXT_PUBLIC_USE_MOCK=true untuk pengujian lokal."
  );
}

export async function invokeUpdateTicketStatusAction(
  _input: UpdateTicketStatusInput
): Promise<ServiceTicket> {
  void _input;
  throw new Error(
    "TODO: Operasi tulis updateStatus melalui Server Action backend (lib/actions/update-ticket-status) belum terhubung. Gunakan NEXT_PUBLIC_USE_MOCK=true untuk pengujian lokal."
  );
}

export async function invokeRequestCostApprovalAction(
  _input: RequestCostApprovalInput
): Promise<{ ticket: ServiceTicket; approval: CostApproval }> {
  void _input;
  throw new Error(
    "TODO: Operasi tulis requestCostApproval melalui Server Action backend belum terhubung. Gunakan NEXT_PUBLIC_USE_MOCK=true untuk pengujian lokal."
  );
}

export async function invokeSubmitCostApprovalAction(
  _input: SubmitCostApprovalInput
): Promise<{ ticket: ServiceTicket; approval: CostApproval }> {
  void _input;
  throw new Error(
    "TODO: Operasi tulis submitCostApproval melalui Server Action backend (lib/actions/submit-cost-approval) belum terhubung. Gunakan NEXT_PUBLIC_USE_MOCK=true untuk pengujian lokal."
  );
}

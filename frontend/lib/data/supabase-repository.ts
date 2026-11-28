import { createClient } from "@/lib/supabase/client";
import { maskLicensePlate } from "@/lib/utils/formatters";
import type { CostApproval, ServiceTicket, StatusLog } from "@/types/database";
import {
  invokeCreateTicketAction,
  invokeRequestCostApprovalAction,
  invokeSubmitCostApprovalAction,
  invokeUpdateTicketStatusAction,
} from "./backend-actions-bridge";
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

/**
 * Repository Supabase untuk mode live.
 * Catatan: Jalur ini BELUM TERUJI karena belum ada kredensial Supabase lokal/remote.
 * Baca & subscribe memakai postgres_changes via lib/supabase/client.ts;
 * operasi tulis mendelegasikan ke Server Actions milik backend lewat backend-actions-bridge.ts.
 */
export const supabaseRepository: TicketRepository = {
  async listTickets(workshopId: string): Promise<BoardTicketRecord[]> {
    const supabase = createClient();
    const { data: tickets, error } = await supabase
      .from("service_tickets")
      .select("*, cost_approvals(*), status_logs(*)")
      .eq("workshop_id", workshopId)
      .order("queue_number", { ascending: true });

    if (error) {
      throw new Error(`Gagal memuat antrean dari Supabase: ${error.message}`);
    }

    return (tickets ?? []).map((row) => {
      const ticketRow = row as ServiceTicket & {
        cost_approvals?: CostApproval[];
        status_logs?: StatusLog[];
      };
      const approvals = [...(ticketRow.cost_approvals ?? [])].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      const logs = [...(ticketRow.status_logs ?? [])].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      return {
        ...ticketRow,
        cost_approvals: approvals,
        latest_approval: approvals[0] ?? null,
        status_logs: logs,
      };
    });
  },

  async getTicketByToken(token: string): Promise<PublicTrackerTicket | null> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("service_tickets")
      .select(
        "id, workshop_id, ticket_code, license_plate, customer_name_initial, complaint, ticket_status, queue_number, tracking_token, created_at, updated_at, ready_at, picked_up_at, workshops(name, address), cost_approvals(*), status_logs(*)"
      )
      .eq("tracking_token", token)
      .single();

    if (error || !data) {
      return null;
    }

    const row = data as unknown as Omit<
      ServiceTicket,
      "mechanic_id" | "customer_whatsapp" | "additional_cost_amount" | "additional_cost_description"
    > & {
      workshops?: { name: string; address: string | null } | null;
      cost_approvals?: CostApproval[];
      status_logs?: StatusLog[];
    };

    const approvals = [...(row.cost_approvals ?? [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const logs = [...(row.status_logs ?? [])].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    return {
      id: row.id,
      workshop_id: row.workshop_id,
      workshop_name: row.workshops?.name ?? "Bengkel Mitra ServisRoda",
      workshop_address: row.workshops?.address ?? null,
      ticket_code: row.ticket_code,
      license_plate: row.license_plate,
      license_plate_masked: maskLicensePlate(row.license_plate),
      customer_name_initial: row.customer_name_initial,
      complaint: row.complaint,
      ticket_status: row.ticket_status,
      queue_number: row.queue_number,
      tracking_token: row.tracking_token,
      estimated_finish_at: row.ready_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      ready_at: row.ready_at,
      picked_up_at: row.picked_up_at,
      cost_approvals: approvals,
      active_approval: approvals[0] ?? null,
      status_logs: logs,
    };
  },

  createTicket(input: CreateTicketInput) {
    return invokeCreateTicketAction(input);
  },

  updateStatus(input: UpdateTicketStatusInput) {
    return invokeUpdateTicketStatusAction(input);
  },

  requestCostApproval(input: RequestCostApprovalInput) {
    return invokeRequestCostApprovalAction(input);
  },

  submitCostApproval(input: SubmitCostApprovalInput) {
    return invokeSubmitCostApprovalAction(input);
  },

  subscribe(
    scope: SubscribeScope,
    onChange: () => void,
    onConnectionChange?: (state: RealtimeConnectionState) => void
  ): () => void {
    const supabase = createClient();
    const filter =
      scope.type === "workshop"
        ? `workshop_id=eq.${scope.workshopId}`
        : `tracking_token=eq.${scope.token}`;

    const channelName =
      scope.type === "workshop"
        ? `workshop-board-${scope.workshopId}`
        : `ticket-tracker-${scope.token}`;

    onConnectionChange?.("CONNECTING");

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_tickets",
          filter,
        },
        () => {
          onChange();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cost_approvals",
        },
        () => {
          onChange();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          onConnectionChange?.("SUBSCRIBED");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          onConnectionChange?.("DISCONNECTED");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  },
};

"use client";

import { memo } from "react";
import { TicketCard } from "@/components/mechanic/TicketCard";
import { UI_TEXT } from "@/lib/constants/ui-text";
import type { BoardTicketRecord } from "@/lib/data/ticket-repository";
import type { TicketStatus } from "@/types/database";

export interface KanbanLaneProps {
  status: TicketStatus;
  label: string;
  tickets: BoardTicketRecord[];
  workshopName: string;
  isOffline: boolean;
  busyTicketId: string | null;
  onStatusChange: (ticketId: string, nextStatus: TicketStatus, note: string) => void;
  onOpenCostApprovalModal: (ticket: BoardTicketRecord) => void;
}

const LANE_HEADER_ACCENTS: Readonly<Record<TicketStatus, string>> = {
  ANTRE: "border-t-4 border-t-[#FBBF24]",
  DIKERJAKAN: "border-t-4 border-t-[#3B82F6]",
  MENUNGGU_SPAREPART: "border-t-4 border-t-[#F59E0B]",
  MENUNGGU_APPROVAL_BIAYA: "border-t-4 border-t-[#EF4444]",
  SELESAI: "border-t-4 border-t-[#22C55E]",
  DIAMBIL: "border-t-4 border-t-[#6B7280]",
  DIBATALKAN: "border-t-4 border-t-[#9CA3AF]",
};

export const KanbanLane = memo(function KanbanLane({
  status,
  label,
  tickets,
  workshopName,
  isOffline,
  busyTicketId,
  onStatusChange,
  onOpenCostApprovalModal,
}: KanbanLaneProps) {
  return (
    <section
      aria-label={`Kolom ${label}`}
      className={`flex w-[84vw] max-w-[330px] shrink-0 snap-start flex-col rounded-card border border-gray-200 bg-gray-100/70 md:w-auto md:max-w-none ${LANE_HEADER_ACCENTS[status]}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-gray-200 bg-surface px-3.5 py-3 rounded-t-[8px]">
        <h2 className="text-sm font-semibold text-gray-900 truncate">{label}</h2>
        <span className="shrink-0 rounded-full bg-gray-200 px-2.5 py-0.5 text-xs font-bold text-gray-900 tabular-nums">
          {tickets.length}
        </span>
      </header>

      <div className="flex-1 space-y-3 p-2.5 md:max-h-[70vh] md:overflow-y-auto">
        {tickets.length === 0 ? (
          <p className="rounded-btn border border-dashed border-gray-300 bg-surface/60 px-3 py-6 text-center text-xs text-gray-500">
            {UI_TEXT.board.emptyLane}
          </p>
        ) : (
          tickets.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              workshopName={workshopName}
              isOffline={isOffline}
              isBusy={busyTicketId === ticket.id}
              onStatusChange={onStatusChange}
              onOpenCostApprovalModal={onOpenCostApprovalModal}
            />
          ))
        )}
      </div>
    </section>
  );
});

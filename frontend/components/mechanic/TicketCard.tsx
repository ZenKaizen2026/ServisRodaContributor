"use client";

import { memo, useMemo } from "react";
import Link from "next/link";
import { MessageCircle, ReceiptText } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  REJECTION_BEHAVIOR,
  getAllowedMechanicNextStatuses,
} from "@/lib/constants/ticket-state";
import { UI_TEXT } from "@/lib/constants/ui-text";
import type { BoardTicketRecord } from "@/lib/data/ticket-repository";
import { formatRupiah, formatTimeWib } from "@/lib/utils/formatters";
import { buildTicketNotificationMessage, generateWaLink } from "@/lib/utils/wa-links";
import type { TicketStatus } from "@/types/database";

export interface TicketCardProps {
  ticket: BoardTicketRecord;
  workshopName: string;
  isOffline: boolean;
  isBusy: boolean;
  onStatusChange: (ticketId: string, nextStatus: TicketStatus, note: string) => void;
  onOpenCostApprovalModal: (ticket: BoardTicketRecord) => void;
}

const TRANSITION_BUTTON_CONFIG: Readonly<
  Partial<
    Record<
      TicketStatus,
      { label: string; note: string; variant: "primary" | "warning" | "success" | "secondary" }
    >
  >
> = {
  DIKERJAKAN: {
    label: "Mulai Dikerjakan",
    note: "Pekerjaan dimulai",
    variant: "primary",
  },
  MENUNGGU_SPAREPART: {
    label: "Tunggu Sparepart",
    note: "Menunggu sparepart tiba",
    variant: "warning",
  },
  SELESAI: {
    label: "Tandai Selesai",
    note: "Pekerjaan selesai, motor siap diambil",
    variant: "success",
  },
  DIAMBIL: {
    label: "Tandai Diambil",
    note: "Motor telah diambil pelanggan",
    variant: "secondary",
  },
};

function getTransitionLabel(
  fromStatus: TicketStatus,
  toStatus: TicketStatus
): { label: string; note: string; variant: "primary" | "warning" | "success" | "secondary" } {
  if (fromStatus === "MENUNGGU_SPAREPART" && toStatus === "DIKERJAKAN") {
    return {
      label: "Sparepart Tiba",
      note: "Sparepart tiba, pekerjaan dilanjutkan",
      variant: "primary",
    };
  }
  if (fromStatus === "MENUNGGU_APPROVAL_BIAYA" && toStatus === "DIKERJAKAN") {
    return {
      label: UI_TEXT.board.continueWithoutExtraCost,
      note: "Melanjutkan pekerjaan tanpa biaya tambahan",
      variant: "primary",
    };
  }
  return (
    TRANSITION_BUTTON_CONFIG[toStatus] ?? {
      label: toStatus,
      note: `Status diubah ke ${toStatus}`,
      variant: "primary",
    }
  );
}

export const TicketCard = memo(function TicketCard({
  ticket,
  workshopName,
  isOffline,
  isBusy,
  onStatusChange,
  onOpenCostApprovalModal,
}: TicketCardProps) {
  const latestApproval = ticket.latest_approval;
  const allowedNext = useMemo(
    () =>
      getAllowedMechanicNextStatuses(
        ticket.ticket_status,
        latestApproval?.approval_status ?? null,
        REJECTION_BEHAVIOR
      ),
    [ticket.ticket_status, latestApproval?.approval_status]
  );

  const waHref = useMemo(() => {
    const baseUrl =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || "http://localhost:3000";
    const trackingUrl = `${baseUrl}/track/${ticket.tracking_token}`;
    const msg = buildTicketNotificationMessage({
      ticketCode: ticket.ticket_code,
      queueNumber: ticket.queue_number,
      status: ticket.ticket_status,
      workshopName,
      trackingUrl,
    });
    return generateWaLink(ticket.customer_whatsapp, msg);
  }, [
    ticket.customer_whatsapp,
    ticket.queue_number,
    ticket.ticket_code,
    ticket.ticket_status,
    ticket.tracking_token,
    workshopName,
  ]);

  const showPreparedDisabledContinueButton =
    ticket.ticket_status === "MENUNGGU_APPROVAL_BIAYA" &&
    latestApproval?.approval_status === "rejected" &&
    !allowedNext.includes("DIKERJAKAN");

  return (
    <article className="rounded-card border border-gray-200 bg-surface p-3.5 shadow-card space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold text-gray-900 truncate" translate="no">
            {ticket.ticket_code}
          </p>
          <p className="text-base font-bold text-gray-900" translate="no">
            {ticket.license_plate}
          </p>
        </div>
        <span className="shrink-0 rounded-btn bg-teal-50 px-2.5 py-1 text-base font-bold text-primary tabular-nums">
          #{ticket.queue_number}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span>{ticket.customer_name_initial || "Tanpa inisial"}</span>
        <span className="tabular-nums">{formatTimeWib(ticket.created_at)}</span>
      </div>

      <p className="text-sm text-gray-800 line-clamp-2 break-words">{ticket.complaint}</p>

      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge status={ticket.ticket_status} size="sm" />
        {latestApproval?.approval_status === "approved" ? (
          <Badge variant="success">
            {UI_TEXT.board.costApprovedBadge} ({formatRupiah(latestApproval.additional_cost_amount)})
          </Badge>
        ) : null}
        {latestApproval?.approval_status === "rejected" ? (
          <Badge variant="error">
            {UI_TEXT.board.costRejectedBadge} ({formatRupiah(latestApproval.additional_cost_amount)})
          </Badge>
        ) : null}
        {latestApproval?.approval_status === "pending" ? (
          <Badge variant="warning">
            {UI_TEXT.board.costPendingBadge} ({formatRupiah(latestApproval.additional_cost_amount)})
          </Badge>
        ) : null}
      </div>

      <div className="space-y-2 pt-1">
        {allowedNext.length > 0 ? (
          <div className="flex flex-col gap-2">
            {allowedNext.map((nextStatus) => {
              const cfg = getTransitionLabel(ticket.ticket_status, nextStatus);
              return (
                <Button
                  key={nextStatus}
                  variant={cfg.variant}
                  size="sm"
                  disabled={isOffline || isBusy}
                  onClick={() => onStatusChange(ticket.id, nextStatus, cfg.note)}
                  className="w-full"
                >
                  {isBusy ? "Memproses…" : cfg.label}
                </Button>
              );
            })}
          </div>
        ) : null}

        {ticket.ticket_status === "DIKERJAKAN" ? (
          <Button
            variant="danger"
            size="sm"
            disabled={isOffline || isBusy || latestApproval?.approval_status === "pending"}
            onClick={() => onOpenCostApprovalModal(ticket)}
            className="w-full"
          >
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
            <span>{UI_TEXT.board.requestCostButton}</span>
          </Button>
        ) : null}

        {showPreparedDisabledContinueButton ? (
          // Disiapkan untuk opsi B (STAY_AND_WAIT_MECHANIC); nonaktif saat REJECTION_BEHAVIOR = RETURN_TO_DIKERJAKAN.
          <Button variant="outline" size="sm" disabled className="w-full">
            {UI_TEXT.board.continueWithoutExtraCost}
          </Button>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm", className: "w-full" })}
          >
            <MessageCircle className="h-4 w-4 text-success" aria-hidden="true" />
            <span>{UI_TEXT.board.openWaButton}</span>
          </a>
          <Link
            href={`/track/${ticket.tracking_token}`}
            className={buttonVariants({ variant: "ghost", size: "sm", className: "w-full" })}
          >
            Lihat Tracker
          </Link>
        </div>
      </div>
    </article>
  );
});

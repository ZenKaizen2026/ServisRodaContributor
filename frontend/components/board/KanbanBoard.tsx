"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, RotateCcw, WifiOff } from "lucide-react";
import { CostApprovalModal } from "@/components/board/CostApprovalModal";
import { KanbanLane } from "@/components/board/KanbanLane";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { BOARD_LANES } from "@/lib/constants/ticket-state";
import { UI_TEXT } from "@/lib/constants/ui-text";
import { isMockMode, ticketRepository } from "@/lib/data";
import type { BoardTicketRecord, RealtimeConnectionState } from "@/lib/data/ticket-repository";
import { useOnlineStatus } from "@/lib/hooks/use-online-status";
import type { TicketStatus } from "@/types/database";

export interface KanbanBoardProps {
  workshopId: string;
  workshopName: string;
}

function getWibDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function KanbanBoard({ workshopId, workshopName }: KanbanBoardProps) {
  const isOnline = useOnlineStatus();
  const [tickets, setTickets] = useState<BoardTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>("CONNECTING");
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [modalTicket, setModalTicket] = useState<BoardTicketRecord | null>(null);

  const fetchBoard = useCallback(async () => {
    try {
      const list = await ticketRepository.listTickets(workshopId);
      setTickets(list);
      setActionError(null);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Gagal memuat papan antrean. Menampilkan data terakhir."
      );
    } finally {
      setLoading(false);
    }
  }, [workshopId]);

  useEffect(() => {
    let active = true;

    const initialLoad = async () => {
      try {
        const list = await ticketRepository.listTickets(workshopId);
        if (!active) return;
        setTickets(list);
        setActionError(null);
      } catch (error) {
        if (!active) return;
        setActionError(
          error instanceof Error
            ? error.message
            : "Gagal memuat papan antrean. Menampilkan data terakhir."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void initialLoad();

    const unsubscribe = ticketRepository.subscribe(
      { type: "workshop", workshopId },
      () => {
        void initialLoad();
      },
      (state) => {
        if (active) {
          setConnectionState(state);
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [workshopId]);

  const isLive = isOnline && connectionState === "SUBSCRIBED";

  const groupedTickets = useMemo(() => {
    const map: Record<TicketStatus, BoardTicketRecord[]> = {
      ANTRE: [],
      DIKERJAKAN: [],
      MENUNGGU_SPAREPART: [],
      MENUNGGU_APPROVAL_BIAYA: [],
      SELESAI: [],
      DIAMBIL: [],
      DIBATALKAN: [],
    };
    for (const ticket of tickets) {
      map[ticket.ticket_status].push(ticket);
    }
    return map;
  }, [tickets]);

  const todayQueueCount = useMemo(() => {
    const todayWib = getWibDateKey(new Date());
    let count = 0;
    for (const ticket of tickets) {
      const ticketDay = getWibDateKey(new Date(ticket.created_at));
      if (ticketDay === todayWib) {
        count += 1;
      }
    }
    return count;
  }, [tickets]);

  const handleStatusChange = useCallback(
    async (ticketId: string, nextStatus: TicketStatus, note: string) => {
      if (!isOnline) {
        setActionError(UI_TEXT.offlineBanner);
        return;
      }
      setActionError(null);
      setBusyTicketId(ticketId);
      try {
        await ticketRepository.updateStatus({
          ticket_id: ticketId,
          next_status: nextStatus,
          changed_by: "mechanic",
          note,
        });
        await fetchBoard();
      } catch (error) {
        setActionError(
          error instanceof Error ? error.message : "Gagal memperbarui status tiket."
        );
      } finally {
        setBusyTicketId(null);
      }
    },
    [isOnline, fetchBoard]
  );

  const handleOpenCostApprovalModal = useCallback((ticket: BoardTicketRecord) => {
    setModalTicket(ticket);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalTicket(null);
  }, []);

  const handleSubmitCostApproval = useCallback(
    async (params: {
      service_ticket_id: string;
      additional_cost_amount: number;
      description: string;
    }) => {
      const result = await ticketRepository.requestCostApproval(params);
      await fetchBoard();
      return { approval: result.approval };
    },
    [fetchBoard]
  );

  const handleResetDemo = useCallback(async () => {
    if (!ticketRepository.resetDemoData) return;
    await ticketRepository.resetDemoData();
    await fetchBoard();
  }, [fetchBoard]);

  return (
    <div className="space-y-4">
      <header className="rounded-card border border-gray-200 bg-surface p-4 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              aria-label={UI_TEXT.common.backHome}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-gray-900 sm:text-2xl text-balance">
                {UI_TEXT.board.title}
              </h1>
              <p className="text-xs text-gray-600" translate="no">
                {workshopName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isMockMode ? <Badge variant="warning">{UI_TEXT.demoBadge}</Badge> : null}

            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                isLive
                  ? "border-green-300 bg-green-50 text-green-900"
                  : "border-red-300 bg-red-50 text-red-900"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${
                  isLive ? "bg-green-600 animate-pulse motion-reduce:animate-none" : "bg-red-600"
                }`}
              />
              <span>{isLive ? UI_TEXT.realtimeLive : UI_TEXT.realtimeDisconnected}</span>
            </div>

            <div className="rounded-btn border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-900 tabular-nums">
              {UI_TEXT.board.todayQueueCountLabel}: {todayQueueCount}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchBoard()}
              aria-label="Muat ulang papan antrean"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Muat Ulang</span>
            </Button>

            {isMockMode && ticketRepository.resetDemoData ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleResetDemo()}
                aria-label="Reset data demo ke kondisi awal"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Reset Demo</span>
              </Button>
            ) : null}

            <Link href="/intake" className={buttonVariants({ variant: "primary", size: "sm" })}>
              <span>{UI_TEXT.board.addTicketButton}</span>
            </Link>
          </div>
        </div>

        {!isOnline ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 rounded-btn border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
          >
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{UI_TEXT.offlineBanner}</span>
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="rounded-btn border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-900"
          >
            {actionError}
          </div>
        ) : null}
      </header>

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[240px] items-center justify-center rounded-card border border-gray-200 bg-surface text-sm text-gray-600"
        >
          {UI_TEXT.common.loading}
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 md:overflow-x-visible">
          {BOARD_LANES.map((lane) => (
            <KanbanLane
              key={lane.status}
              status={lane.status}
              label={lane.label}
              tickets={groupedTickets[lane.status]}
              workshopName={workshopName}
              isOffline={!isOnline}
              busyTicketId={busyTicketId}
              onStatusChange={handleStatusChange}
              onOpenCostApprovalModal={handleOpenCostApprovalModal}
            />
          ))}
        </div>
      )}

      <CostApprovalModal
        key={modalTicket?.id ?? "closed"}
        ticket={modalTicket}
        isOffline={!isOnline}
        onClose={handleCloseModal}
        onSubmitApproval={handleSubmitCostApproval}
      />
    </div>
  );
}

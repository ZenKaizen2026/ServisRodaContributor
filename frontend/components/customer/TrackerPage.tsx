"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, MessageCircle, WifiOff } from "lucide-react";
import { CostApproval } from "@/components/customer/CostApproval";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Timeline, type TimelineItem } from "@/components/ui/timeline";
import { UI_TEXT } from "@/lib/constants/ui-text";
import { isMockMode, ticketRepository } from "@/lib/data";
import type { PublicTrackerTicket, RealtimeConnectionState } from "@/lib/data/ticket-repository";
import { useOnlineStatus } from "@/lib/hooks/use-online-status";
import { formatDateTimeWib, getStatusLabel } from "@/lib/utils/formatters";
import { buildCustomerToWorkshopMessage, generateWaLink } from "@/lib/utils/wa-links";
import type { TicketStatus } from "@/types/database";

export interface TrackerPageProps {
  token: string;
}

const MAIN_STEPS: ReadonlyArray<{ status: TicketStatus; label: string }> = [
  { status: "ANTRE", label: "Antre" },
  { status: "DIKERJAKAN", label: "Dikerjakan" },
  { status: "SELESAI", label: "Selesai" },
  { status: "DIAMBIL", label: "Diambil" },
];

function buildTimelineItems(ticket: PublicTrackerTicket): TimelineItem[] {
  const statusOrder: Record<TicketStatus, number> = {
    ANTRE: 0,
    DIKERJAKAN: 1,
    MENUNGGU_SPAREPART: 1,
    MENUNGGU_APPROVAL_BIAYA: 1,
    SELESAI: 2,
    DIAMBIL: 3,
    DIBATALKAN: -1,
  };

  const currentRank = statusOrder[ticket.ticket_status];

  return MAIN_STEPS.map((step, idx) => {
    const logForStep = ticket.status_logs.find((l) => l.new_status === step.status);
    let time: string | null = logForStep?.created_at ?? null;
    if (step.status === "ANTRE" && !time) time = ticket.created_at;
    if (step.status === "SELESAI" && !time) time = ticket.ready_at;
    if (step.status === "DIAMBIL" && !time) time = ticket.picked_up_at;

    const completed =
      currentRank >= 0 &&
      (idx < currentRank ||
        (idx === currentRank &&
          (step.status === "SELESAI" || step.status === "DIAMBIL")));

    const isCurrent =
      currentRank === idx &&
      ticket.ticket_status !== "SELESAI" &&
      ticket.ticket_status !== "DIAMBIL";

    return {
      status: step.status,
      label: step.label,
      completed,
      isCurrent,
      time,
      description: logForStep?.changed_at_note ?? null,
    };
  });
}

export function TrackerPage({ token }: TrackerPageProps) {
  const [ticket, setTicket] = useState<PublicTrackerTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>("CONNECTING");
  const isOnline = useOnlineStatus();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadTicket = useCallback(async () => {
    try {
      const data = await ticketRepository.getTicketByToken(token);
      if (!data) {
        setTicket(null);
        setNotFoundError(true);
      } else {
        setTicket(data);
        setNotFoundError(false);
      }
      setLoadError(null);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Gagal memuat status pelacakan. Periksa koneksi Anda."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const data = await ticketRepository.getTicketByToken(token);
        if (!active) return;
        if (!data) {
          setTicket(null);
          setNotFoundError(true);
        } else {
          setTicket(data);
          setNotFoundError(false);
        }
        setLoadError(null);
      } catch (error) {
        if (!active) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "Gagal memuat status pelacakan. Periksa koneksi Anda."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void refresh();

    const unsubscribe = ticketRepository.subscribe(
      { type: "token", token },
      () => {
        void refresh();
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
  }, [token]);

  const handleDecision = async (decision: "approved" | "rejected") => {
    if (!ticket || !ticket.active_approval) return;
    await ticketRepository.submitCostApproval({
      tracking_token: ticket.tracking_token,
      service_ticket_id: ticket.id,
      approval_id: ticket.active_approval.id,
      decision,
    });
    setToastMessage(UI_TEXT.tracker.decisionToast);
    await loadTicket();
  };

  if (loading) {
    return (
      <main
        id="main-content"
        className="mx-auto flex min-h-screen max-w-[600px] flex-col items-center justify-center px-4 py-12"
      >
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center gap-3 text-center"
        >
          <div className="h-10 w-10 animate-spin motion-reduce:animate-none rounded-full border-4 border-gray-200 border-t-primary" />
          <p className="text-sm font-medium text-gray-700">{UI_TEXT.common.loading}</p>
        </div>
      </main>
    );
  }

  if (notFoundError || !ticket) {
    return (
      <main
        id="main-content"
        className="mx-auto flex min-h-screen max-w-[600px] flex-col justify-center px-4 py-12"
      >
        <Card className="text-center">
          <CardHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-error">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-gray-900 text-balance">
              {UI_TEXT.tracker.notFoundTitle}
            </h1>
            <CardDescription>{loadError ?? UI_TEXT.tracker.notFoundDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              {UI_TEXT.common.backHome}
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const timelineItems = buildTimelineItems(ticket);
  const isSideStatusActive =
    ticket.ticket_status === "MENUNGGU_SPAREPART" ||
    ticket.ticket_status === "MENUNGGU_APPROVAL_BIAYA" ||
    ticket.ticket_status === "DIBATALKAN";
  const isDisconnected = !isOnline || connectionState === "DISCONNECTED";

  const workshopWaNumber = process.env.NEXT_PUBLIC_WORKSHOP_WA || "";
  const workshopWaHref = workshopWaNumber
    ? generateWaLink(
        workshopWaNumber,
        buildCustomerToWorkshopMessage({
          ticketCode: ticket.ticket_code,
          queueNumber: ticket.queue_number,
        })
      )
    : null;

  return (
    <main id="main-content" className="mx-auto min-h-screen max-w-[600px] space-y-4 px-4 py-6 sm:px-6">
      <header className="space-y-2 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary" translate="no">
            {UI_TEXT.brandName}
          </span>
          {isMockMode ? <Badge variant="warning">{UI_TEXT.demoBadge}</Badge> : null}
        </div>
        <h1 className="text-2xl font-bold text-gray-900 text-balance">{UI_TEXT.tracker.title}</h1>
        <p className="text-sm text-gray-600">{ticket.workshop_name}</p>
      </header>

      {isDisconnected ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-card border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
        >
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{UI_TEXT.tracker.disconnectedBanner}</span>
        </div>
      ) : null}

      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-card border border-green-300 bg-green-50 p-3.5 text-sm font-semibold text-green-900"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-gray-500">{UI_TEXT.tracker.ticketCodeLabel}</p>
              <p className="text-lg font-semibold text-gray-900 font-mono" translate="no">
                {ticket.ticket_code}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-gray-500">{UI_TEXT.tracker.queueNumberLabel}</p>
              <p className="text-[32px] font-bold leading-none text-primary tabular-nums">
                #{ticket.queue_number}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-btn bg-gray-50 p-3">
            <span className="text-sm font-medium text-gray-700">
              {UI_TEXT.tracker.currentStatusLabel}
            </span>
            <StatusBadge status={ticket.ticket_status} size="lg" />
          </div>

          {isSideStatusActive ? (
            <div
              role="status"
              className={
                ticket.ticket_status === "MENUNGGU_APPROVAL_BIAYA"
                  ? "rounded-btn border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-900"
                  : "rounded-btn border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-950"
              }
            >
              Status aktif saat ini:{" "}
              <strong>{getStatusLabel(ticket.ticket_status)}</strong>
              {ticket.ticket_status === "MENUNGGU_SPAREPART"
                ? " — Bengkel sedang menunggu suku cadang tiba sebelum melanjutkan pengerjaan."
                : ticket.ticket_status === "MENUNGGU_APPROVAL_BIAYA"
                  ? " — Mohon tinjau pengajuan biaya tambahan di bawah ini."
                  : " — Tiket layanan dibatalkan."}
            </div>
          ) : null}

          <dl className="divide-y divide-gray-100 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt className="text-gray-600">{UI_TEXT.tracker.plateLabel}</dt>
              <dd className="font-mono font-semibold text-gray-900" translate="no">
                {ticket.license_plate_masked}
              </dd>
            </div>

            {ticket.customer_name_initial ? (
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <dt className="text-gray-600">Pelanggan</dt>
                <dd className="font-medium text-gray-900">{ticket.customer_name_initial}</dd>
              </div>
            ) : null}

            <div className="py-2.5">
              <dt className="text-gray-600">{UI_TEXT.tracker.complaintLabel}</dt>
              <dd className="mt-1 font-medium text-gray-900 break-words">{ticket.complaint}</dd>
            </div>

            {ticket.estimated_finish_at ? (
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <dt className="flex items-center gap-1.5 text-gray-600">
                  <Clock className="h-4 w-4 text-gray-500" aria-hidden="true" />
                  <span>{UI_TEXT.tracker.estimateLabel}</span>
                </dt>
                <dd className="text-right">
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {formatDateTimeWib(ticket.estimated_finish_at)}
                  </span>
                  <span className="ml-1.5 text-xs text-gray-500">
                    ({UI_TEXT.tracker.estimateDisclaimer})
                  </span>
                </dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      {ticket.active_approval ? (
        <CostApproval
          approval={ticket.active_approval}
          isOffline={!isOnline}
          onDecide={handleDecision}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{UI_TEXT.tracker.timelineTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline items={timelineItems} />
        </CardContent>
      </Card>

      <div className="pt-1">
        {workshopWaHref ? (
          <a
            href={workshopWaHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "primary", size: "lg", className: "w-full" })}
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span>{UI_TEXT.tracker.contactWorkshopButton}</span>
          </a>
        ) : (
          <p className="rounded-btn border border-gray-200 bg-surface p-3 text-center text-xs text-gray-600">
            Nomor WhatsApp bengkel belum dikonfigurasi pada variabel lingkungan{" "}
            <code translate="no">NEXT_PUBLIC_WORKSHOP_WA</code>.
          </p>
        )}
      </div>
    </main>
  );
}

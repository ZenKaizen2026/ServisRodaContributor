"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, MessageCircle, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { UI_TEXT } from "@/lib/constants/ui-text";
import type { BoardTicketRecord } from "@/lib/data/ticket-repository";
import { formatRupiah } from "@/lib/utils/formatters";
import { buildCostApprovalWaMessage, generateWaLink } from "@/lib/utils/wa-links";
import { requestCostApprovalSchema } from "@/lib/validations/ticket.schema";
import type { CostApproval } from "@/types/database";

export interface CostApprovalModalProps {
  ticket: BoardTicketRecord | null;
  isOffline: boolean;
  onClose: () => void;
  onSubmitApproval: (params: {
    service_ticket_id: string;
    additional_cost_amount: number;
    description: string;
  }) => Promise<{ approval: CostApproval }>;
}

export function CostApprovalModal({
  ticket,
  isOffline,
  onClose,
  onSubmitApproval,
}: CostApprovalModalProps) {
  const [description, setDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdApproval, setCreatedApproval] = useState<CostApproval | null>(null);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ticket) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    dialogRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [ticket, onClose]);

  const approvalUrl = useMemo(() => {
    if (!ticket) return "";
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || "http://localhost:3000";
    return `${origin}/track/${ticket.tracking_token}#approval`;
  }, [ticket]);

  const waHref = useMemo(() => {
    if (!ticket || !createdApproval) return "";
    const message = buildCostApprovalWaMessage({
      ticketCode: ticket.ticket_code,
      amount: createdApproval.additional_cost_amount,
      description: createdApproval.description,
      approvalUrl,
    });
    return generateWaLink(ticket.customer_whatsapp, message);
  }, [ticket, createdApproval, approvalUrl]);

  if (!ticket) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isOffline) {
      setFormError(UI_TEXT.offlineBanner);
      return;
    }

    const numericAmount = Number(amountInput.replace(/\D/g, ""));
    const parsed = requestCostApprovalSchema.safeParse({
      service_ticket_id: ticket.id,
      additional_cost_amount: numericAmount,
      description,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message || "Periksa kembali rincian dan estimasi biaya.");
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const result = await onSubmitApproval(parsed.data);
      setCreatedApproval(result.approval);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Gagal mengajukan biaya tambahan."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!approvalUrl) return;
    try {
      await navigator.clipboard.writeText(approvalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-contain"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cost-approval-modal-title"
        className="w-full max-w-md rounded-card border border-gray-200 bg-surface p-5 shadow-xl overscroll-contain focus:outline-none"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="cost-approval-modal-title" className="text-lg font-bold text-gray-900">
              {UI_TEXT.board.modalTitle}
            </h2>
            <p className="text-xs text-gray-600" translate="no">
              {ticket.ticket_code} • {ticket.license_plate} (#{ticket.queue_number})
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={UI_TEXT.common.close}
            className="shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        {createdApproval ? (
          <div className="space-y-4">
            <div className="rounded-btn border border-green-300 bg-green-50 p-3.5 text-sm text-green-950">
              <p className="font-semibold">{UI_TEXT.board.approvalLinkReadyTitle}</p>
              <p className="mt-1 text-xs">{UI_TEXT.board.approvalLinkReadyDesc}</p>
              <p className="mt-2 font-bold tabular-nums">
                {formatRupiah(createdApproval.additional_cost_amount)}
              </p>
            </div>

            <div className="rounded-btn border border-gray-200 bg-gray-50 p-3 space-y-2">
              <p className="text-xs font-medium text-gray-600">Tautan Persetujuan Pelanggan</p>
              <p className="break-all font-mono text-xs text-primary" translate="no">
                {approvalUrl}
              </p>
              <Button variant="outline" size="sm" onClick={handleCopy} className="w-full">
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-success" aria-hidden="true" />
                    <span>{UI_TEXT.common.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{UI_TEXT.common.copyLink}</span>
                  </>
                )}
              </Button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "success", size: "md", className: "w-full" })}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{UI_TEXT.board.openWaButton}</span>
              </a>
              <Button variant="primary" size="md" onClick={onClose} className="w-full">
                Selesai
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="approval-description" className="block text-sm font-medium text-gray-900">
                {UI_TEXT.board.modalDescriptionLabel} <span className="text-error">*</span>
              </label>
              <Textarea
                id="approval-description"
                name="description"
                rows={3}
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={UI_TEXT.board.modalDescriptionPlaceholder}
                hasError={Boolean(formError)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="approval-amount" className="block text-sm font-medium text-gray-900">
                {UI_TEXT.board.modalAmountLabel} <span className="text-error">*</span>
              </label>
              <Input
                id="approval-amount"
                name="additional_cost_amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ""))}
                placeholder={UI_TEXT.board.modalAmountPlaceholder}
                hasError={Boolean(formError)}
                className="font-mono tabular-nums"
              />
              {amountInput ? (
                <p className="text-xs text-gray-600 tabular-nums">
                  Terbaca: {formatRupiah(Number(amountInput) || 0)}
                </p>
              ) : null}
            </div>

            {formError ? (
              <div
                role="alert"
                className="rounded-btn border border-red-300 bg-red-50 p-2.5 text-xs font-medium text-red-900"
              >
                {formError}
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button variant="outline" size="md" onClick={onClose}>
                {UI_TEXT.common.cancel}
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="md"
                disabled={submitting || isOffline}
              >
                {submitting ? UI_TEXT.board.modalSubmitting : UI_TEXT.board.modalSubmit}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

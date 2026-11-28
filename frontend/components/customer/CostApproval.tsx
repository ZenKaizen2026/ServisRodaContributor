"use client";

import { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REJECTION_BEHAVIOR } from "@/lib/constants/ticket-state";
import { UI_TEXT } from "@/lib/constants/ui-text";
import { formatDateTimeWib, formatRupiah } from "@/lib/utils/formatters";
import type { CostApproval as CostApprovalRecord } from "@/types/database";

export interface CostApprovalProps {
  approval: CostApprovalRecord;
  isOffline?: boolean;
  onDecide: (decision: "approved" | "rejected") => Promise<void>;
}

export function CostApproval({ approval, isOffline = false, onDecide }: CostApprovalProps) {
  const [submittingDecision, setSubmittingDecision] = useState<"approved" | "rejected" | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDecision = async (decision: "approved" | "rejected") => {
    if (approval.approval_status !== "pending" || submittingDecision || isOffline) {
      return;
    }
    setErrorMessage(null);
    setSubmittingDecision(decision);
    try {
      await onDecide(decision);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan keputusan. Silakan coba lagi."
      );
    } finally {
      setSubmittingDecision(null);
    }
  };

  const isPending = approval.approval_status === "pending";
  const isApproved = approval.approval_status === "approved";

  return (
    <Card
      id="approval"
      className={
        isPending
          ? "border-red-300 bg-red-50/70"
          : isApproved
            ? "border-green-300 bg-green-50/70"
            : "border-amber-300 bg-amber-50/70"
      }
    >
      <CardHeader>
        <div className="flex items-start gap-2.5">
          {isPending ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
          ) : isApproved ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <CardTitle className="text-lg text-gray-900">{UI_TEXT.tracker.approvalTitle}</CardTitle>
            <CardDescription className="text-gray-700">
              {isPending
                ? UI_TEXT.tracker.approvalNotice
                : isApproved
                  ? UI_TEXT.tracker.decidedApprovedNotice
                  : REJECTION_BEHAVIOR === "RETURN_TO_DIKERJAKAN"
                    ? UI_TEXT.tracker.decidedRejectedReturnNotice
                    : UI_TEXT.tracker.decidedRejectedWaitNotice}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-btn border border-gray-200 bg-surface p-3.5 space-y-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
              Rincian Pekerjaan Tambahan
            </p>
            <p className="mt-1 text-sm font-medium text-gray-900 break-words">
              {approval.description}
            </p>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-gray-100 pt-2">
            <span className="text-xs font-medium text-gray-600">
              {UI_TEXT.tracker.approvalAmountLabel}
            </span>
            <span className="text-xl font-bold text-gray-900 tabular-nums">
              {formatRupiah(approval.additional_cost_amount)}
            </span>
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-btn border border-red-300 bg-red-100 px-3 py-2 text-sm font-medium text-red-900"
          >
            {errorMessage}
          </div>
        ) : null}

        {isPending ? (
          <div className="space-y-2">
            <p id="approval-decision-hint" className="text-xs text-gray-600">
              Satu keputusan per permintaan. Setelah dipilih, keputusan tidak dapat diubah.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button
                variant="success"
                size="lg"
                disabled={Boolean(submittingDecision) || isOffline}
                aria-describedby="approval-decision-hint"
                onClick={() => handleDecision("approved")}
                className="w-full"
              >
                {submittingDecision === "approved"
                  ? "Menyimpan…"
                  : UI_TEXT.tracker.approveButton}
              </Button>
              <Button
                variant="danger"
                size="lg"
                disabled={Boolean(submittingDecision) || isOffline}
                aria-describedby="approval-decision-hint"
                onClick={() => handleDecision("rejected")}
                className="w-full"
              >
                {submittingDecision === "rejected"
                  ? "Menyimpan…"
                  : UI_TEXT.tracker.rejectButton}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-btn border border-gray-200 bg-surface px-3.5 py-2.5 text-sm">
            <span className="font-semibold text-gray-900">
              Status Keputusan:{" "}
              <span className={isApproved ? "text-success" : "text-error"}>
                {isApproved ? "Disetujui" : "Ditolak"}
              </span>
            </span>
            {approval.customer_decided_at ? (
              <span className="text-xs text-gray-600 tabular-nums">
                {formatDateTimeWib(approval.customer_decided_at)}
              </span>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

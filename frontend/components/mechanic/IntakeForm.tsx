"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CheckCircle2, Copy, MessageCircle, Plus, Timer, WifiOff } from "lucide-react";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { QUICK_COMPLAINT_SUGGESTIONS, UI_TEXT } from "@/lib/constants/ui-text";
import { isMockMode, ticketRepository } from "@/lib/data";
import { useOnlineStatus } from "@/lib/hooks/use-online-status";
import { buildTicketNotificationMessage, generateWaLink } from "@/lib/utils/wa-links";
import { intakeFormSchema, type IntakeFormValues } from "@/lib/validations/ticket.schema";
import type { ServiceTicket } from "@/types/database";

const DynamicQrCode = dynamic(
  () => import("qrcode.react").then((mod) => mod.QRCodeSVG),
  {
    ssr: false,
    loading: () => (
      <div
        aria-label="Memuat kode QR…"
        className="h-[144px] w-[144px] rounded-btn border border-gray-200 bg-gray-100"
      />
    ),
  }
);

export interface IntakeFormProps {
  workshopId: string;
  mechanicId: string;
  workshopName: string;
}

function formatStopwatch(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function IntakeForm({ workshopId, mechanicId, workshopName }: IntakeFormProps) {
  const isOnline = useOnlineStatus();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<ServiceTicket | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const form = useForm<IntakeFormValues>({
    resolver: zodResolver(intakeFormSchema),
    mode: "onChange",
    defaultValues: {
      license_plate: "",
      customer_whatsapp: "",
      customer_name_initial: "",
      complaint: "",
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    control,
    reset,
    formState: { errors, isSubmitting, isValid },
  } = form;

  const complaintValue = useWatch({ control, name: "complaint" });

  useEffect(() => {
    if (createdTicket) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [createdTicket]);

  const trackingRelativePath = createdTicket
    ? `/track/${createdTicket.tracking_token}`
    : "";

  const trackingAbsoluteUrl = useMemo(() => {
    if (!createdTicket) return "";
    const configuredBase = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
    const origin =
      typeof window !== "undefined" ? window.location.origin : configuredBase || "http://localhost:3000";
    return `${origin}/track/${createdTicket.tracking_token}`;
  }, [createdTicket]);

  const waHref = useMemo(() => {
    if (!createdTicket) return "";
    const message = buildTicketNotificationMessage({
      ticketCode: createdTicket.ticket_code,
      queueNumber: createdTicket.queue_number,
      status: createdTicket.ticket_status,
      workshopName,
      trackingUrl: trackingAbsoluteUrl,
    });
    return generateWaLink(createdTicket.customer_whatsapp, message);
  }, [createdTicket, trackingAbsoluteUrl, workshopName]);

  const onValidSubmit = async (values: IntakeFormValues) => {
    if (!isOnline) {
      setSubmitError(UI_TEXT.offlineBanner);
      return;
    }
    setSubmitError(null);
    try {
      const ticket = await ticketRepository.createTicket({
        workshop_id: workshopId,
        mechanic_id: mechanicId,
        license_plate: values.license_plate,
        customer_whatsapp: values.customer_whatsapp,
        customer_name_initial: values.customer_name_initial || null,
        complaint: values.complaint,
      });
      setCreatedTicket(ticket);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan tiket. Silakan coba lagi."
      );
    }
  };

  const onInvalidSubmit = (fieldErrors: FieldErrors<IntakeFormValues>) => {
    const order: Array<keyof IntakeFormValues> = [
      "license_plate",
      "customer_whatsapp",
      "customer_name_initial",
      "complaint",
    ];
    const firstInvalid = order.find((key) => Boolean(fieldErrors[key]));
    if (firstInvalid) {
      setFocus(firstInvalid);
    }
  };

  const handleResetForNewTicket = () => {
    reset({
      license_plate: "",
      customer_whatsapp: "",
      customer_name_initial: "",
      complaint: "",
    });
    setCreatedTicket(null);
    setElapsedSeconds(0);
    setSubmitError(null);
    setCopiedLink(false);
  };

  const handleCopyLink = async () => {
    if (!trackingAbsoluteUrl) return;
    try {
      await navigator.clipboard.writeText(trackingAbsoluteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleQuickSuggestion = (suggestion: string) => {
    const current = (complaintValue ?? "").trim();
    const nextValue = current
      ? current.toLowerCase().includes(suggestion.toLowerCase())
        ? current
        : `${current}; ${suggestion}`.slice(0, 200)
      : suggestion;
    setValue("complaint", nextValue, { shouldValidate: true, shouldDirty: true });
  };

  if (createdTicket) {
    return (
      <Card className="mx-auto max-w-[500px]">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-success">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 text-balance">
            {UI_TEXT.intake.successTitle}
          </h1>
          <CardDescription>{UI_TEXT.intake.successSubtitle}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3 rounded-card border border-gray-200 bg-gray-50 p-4 text-center">
            <div>
              <p className="text-xs font-medium text-gray-500">{UI_TEXT.intake.ticketCodeLabel}</p>
              <p className="mt-1 font-mono text-base font-bold text-gray-900" translate="no">
                {createdTicket.ticket_code}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500">{UI_TEXT.intake.queueNumberLabel}</p>
              <p className="mt-1 text-[32px] font-bold leading-none text-primary tabular-nums">
                #{createdTicket.queue_number}
              </p>
            </div>
          </div>

          <div className="rounded-btn border border-gray-200 bg-surface p-3.5 space-y-2">
            <p className="text-xs font-medium text-gray-600">{UI_TEXT.intake.trackLinkLabel}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href={trackingRelativePath}
                className="min-w-0 flex-1 truncate text-sm font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                translate="no"
              >
                {trackingAbsoluteUrl}
              </Link>
              <Button variant="outline" size="sm" onClick={handleCopyLink}>
                {copiedLink ? (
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
          </div>

          <div className="flex flex-col items-center gap-2 rounded-btn border border-gray-200 bg-surface p-4">
            <p className="text-xs font-medium text-gray-600">{UI_TEXT.intake.qrHeading}</p>
            <DynamicQrCode value={trackingAbsoluteUrl} size={144} level="M" />
            <p className="text-xs text-gray-500 tabular-nums">
              Durasi input: {formatStopwatch(elapsedSeconds)}
            </p>
          </div>

          <div className="space-y-2.5">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "success", size: "lg", className: "w-full" })}
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>{UI_TEXT.common.openWhatsApp}</span>
            </a>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button
                variant="primary"
                size="md"
                onClick={handleResetForNewTicket}
                className="w-full"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{UI_TEXT.intake.newTicketButton}</span>
              </Button>
              <Link
                href="/board"
                className={buttonVariants({ variant: "outline", size: "md", className: "w-full" })}
              >
                {UI_TEXT.intake.goToBoardButton}
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto max-w-[500px]">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-primary" translate="no">
            {workshopName}
          </span>
          {isMockMode ? <Badge variant="warning">{UI_TEXT.demoBadge}</Badge> : null}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 text-balance">
          {UI_TEXT.intake.title}
        </h1>
        <CardDescription>{UI_TEXT.intake.subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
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

        <div
          aria-live="off"
          className={`flex items-center justify-between rounded-btn border px-3 py-2 text-xs ${
            elapsedSeconds > 30
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-gray-200 bg-gray-50 text-gray-700"
          }`}
        >
          <span className="flex items-center gap-1.5 font-medium">
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>{UI_TEXT.intake.stopwatchLabel}:</span>
            <span className="font-mono text-sm font-bold tabular-nums">
              {formatStopwatch(elapsedSeconds)}
            </span>
          </span>
          <span>{UI_TEXT.intake.stopwatchHint}</span>
        </div>

        <form onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="intake-license-plate" className="block text-sm font-medium text-gray-900">
              {UI_TEXT.intake.plateLabel} <span className="text-error">*</span>
            </label>
            <Input
              id="intake-license-plate"
              type="text"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              placeholder={UI_TEXT.intake.platePlaceholder}
              hasError={Boolean(errors.license_plate)}
              aria-describedby={errors.license_plate ? "intake-plate-error" : undefined}
              className="uppercase font-mono"
              {...register("license_plate", {
                onChange: (event) => {
                  const normalized = String(event.target.value)
                    .toUpperCase()
                    .replace(/\s{2,}/g, " ");
                  setValue("license_plate", normalized, { shouldValidate: true });
                },
              })}
            />
            {errors.license_plate ? (
              <p id="intake-plate-error" role="alert" className="text-xs font-medium text-error">
                {errors.license_plate.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="intake-whatsapp" className="block text-sm font-medium text-gray-900">
              {UI_TEXT.intake.whatsappLabel} <span className="text-error">*</span>
            </label>
            <Input
              id="intake-whatsapp"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              maxLength={15}
              placeholder={UI_TEXT.intake.whatsappPlaceholder}
              hasError={Boolean(errors.customer_whatsapp)}
              aria-describedby={
                errors.customer_whatsapp ? "intake-wa-hint intake-wa-error" : "intake-wa-hint"
              }
              className="font-mono tabular-nums"
              {...register("customer_whatsapp", {
                onChange: (event) => {
                  const digitsOnly = String(event.target.value).replace(/\D/g, "");
                  setValue("customer_whatsapp", digitsOnly, { shouldValidate: true });
                },
              })}
            />
            <p id="intake-wa-hint" className="text-xs text-gray-600">
              {UI_TEXT.intake.whatsappHint}
            </p>
            {errors.customer_whatsapp ? (
              <p id="intake-wa-error" role="alert" className="text-xs font-medium text-error">
                {errors.customer_whatsapp.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="intake-customer-name" className="block text-sm font-medium text-gray-900">
              {UI_TEXT.intake.nameLabel}
            </label>
            <Input
              id="intake-customer-name"
              type="text"
              autoComplete="off"
              maxLength={50}
              placeholder={UI_TEXT.intake.namePlaceholder}
              hasError={Boolean(errors.customer_name_initial)}
              aria-describedby={errors.customer_name_initial ? "intake-name-error" : undefined}
              {...register("customer_name_initial")}
            />
            {errors.customer_name_initial ? (
              <p id="intake-name-error" role="alert" className="text-xs font-medium text-error">
                {errors.customer_name_initial.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="intake-complaint" className="block text-sm font-medium text-gray-900">
                {UI_TEXT.intake.complaintLabel} <span className="text-error">*</span>
              </label>
              <span className="text-xs text-gray-500 tabular-nums">
                {(complaintValue ?? "").length}/200
              </span>
            </div>
            <Textarea
              id="intake-complaint"
              rows={3}
              maxLength={200}
              placeholder={UI_TEXT.intake.complaintPlaceholder}
              hasError={Boolean(errors.complaint)}
              aria-describedby={errors.complaint ? "intake-complaint-error" : undefined}
              {...register("complaint")}
            />
            {errors.complaint ? (
              <p id="intake-complaint-error" role="alert" className="text-xs font-medium text-error">
                {errors.complaint.message}
              </p>
            ) : null}

            <div className="pt-1">
              <p className="mb-1.5 text-xs font-medium text-gray-600">
                {UI_TEXT.intake.quickSuggestionsLabel}:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COMPLAINT_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleQuickSuggestion(suggestion)}
                    className="min-h-[44px] rounded-full border border-gray-300 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-800 transition-colors duration-150 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-btn border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900"
            >
              {submitError}
            </div>
          ) : null}

          <Button
            type="submit"
            variant="success"
            size="lg"
            disabled={!isValid || isSubmitting || !isOnline}
            className="w-full"
          >
            {isSubmitting ? UI_TEXT.intake.submittingButton : UI_TEXT.intake.submitButton}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

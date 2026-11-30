"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import {
  DEFAULT_SERVICE,
  DEFAULT_WORKSHOP_ID,
  SERVICES,
  WORKSHOPS,
  getTodayDateValue,
  getTomorrowDateValue,
  type BookingFormValues,
  type BookingSeed,
  type ServiceCategory,
} from "@/components/customer/customer-portal-data";

const FIELD_CLASS =
  "h-11 w-full rounded-lg border border-[#E3D2CA] bg-[#FFFDFB] px-3 text-[13px] text-[#2B1B24] transition-colors placeholder:text-[#8A6B79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]";

interface PortalModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function PortalModal({ title, subtitle, onClose, children }: PortalModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusable = () => {
      const panel = panelRef.current;
      if (!panel) return [];

      return Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      const target =
        panelRef.current?.querySelector<HTMLElement>("[data-autofocus]") ?? getFocusable()[0];
      target?.focus();
    }, 40);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      previousActive?.focus();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#2B1B24]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] border border-[#EEDFD7] bg-[#FFFDFB] p-5 shadow-[0_30px_80px_-30px_rgba(43,27,36,0.6)] sm:max-w-[500px] sm:rounded-[24px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-[19px] font-extrabold tracking-[-0.02em] text-[#2B1B24]"
            >
              {title}
            </h2>
            {subtitle ? (
              <p id={subtitleId} className="mt-1 text-[12px] leading-relaxed text-[#6F5A66]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#6F5A66] transition-colors hover:bg-[#F5EDE9] hover:text-[#2B1B24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]"
          >
            <i className="bi bi-x-lg text-[15px] leading-none" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

interface BookingModalProps {
  seed: BookingSeed;
  onClose: () => void;
  onSubmit: (values: BookingFormValues) => void;
}

export function BookingModal({ seed, onClose, onSubmit }: BookingModalProps) {
  const [workshopId, setWorkshopId] = useState(seed.workshopId ?? DEFAULT_WORKSHOP_ID);
  const [service, setService] = useState<ServiceCategory>(seed.service ?? DEFAULT_SERVICE);
  const [date, setDate] = useState(() => getTomorrowDateValue());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const today = getTodayDateValue();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!WORKSHOPS.some((workshop) => workshop.id === workshopId)) {
      setError("Choose a workshop to send your request to.");
      return;
    }

    if (!SERVICES.some((item) => item.category === service)) {
      setError("Choose a service for your vehicle.");
      return;
    }

    if (!date) {
      setError("Choose a preferred date.");
      return;
    }

    if (date < today) {
      setError("Choose a date from today onwards.");
      return;
    }

    onSubmit({ workshopId, service, date, notes });
  };

  return (
    <PortalModal
      title="Request a service"
      subtitle="Send a booking request to a nearby workshop. The workshop will confirm your appointment."
      onClose={onClose}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="booking-workshop" className="block text-[12px] font-semibold text-[#4A3240]">
            Workshop
          </label>
          <div className="relative mt-1.5">
            <select
              id="booking-workshop"
              data-autofocus
              value={workshopId}
              onChange={(event) => {
                setWorkshopId(event.target.value);
                setError(null);
              }}
              className={cn(FIELD_CLASS, "appearance-none pr-9")}
            >
              {WORKSHOPS.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.name} · {workshop.area}
                </option>
              ))}
            </select>
            <i
              className="bi bi-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] leading-none text-[#7E6270]"
              aria-hidden="true"
            />
          </div>
        </div>

        <div>
          <label htmlFor="booking-service" className="block text-[12px] font-semibold text-[#4A3240]">
            Service
          </label>
          <div className="relative mt-1.5">
            <select
              id="booking-service"
              value={service}
              onChange={(event) => {
                setService(event.target.value as ServiceCategory);
                setError(null);
              }}
              className={cn(FIELD_CLASS, "appearance-none pr-9")}
            >
              {SERVICES.map((item) => (
                <option key={item.id} value={item.category}>
                  {item.name} · {item.price}
                </option>
              ))}
            </select>
            <i
              className="bi bi-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] leading-none text-[#7E6270]"
              aria-hidden="true"
            />
          </div>
        </div>

        <div>
          <label htmlFor="booking-date" className="block text-[12px] font-semibold text-[#4A3240]">
            Preferred date
          </label>
          <input
            id="booking-date"
            type="date"
            min={today}
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
            className={cn(FIELD_CLASS, "mt-1.5")}
          />
        </div>

        <div>
          <label htmlFor="booking-notes" className="block text-[12px] font-semibold text-[#4A3240]">
            Notes <span className="font-normal text-[#7E6270]">(optional)</span>
          </label>
          <textarea
            id="booking-notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Tell the workshop what your vehicle needs."
            className="mt-1.5 min-h-[88px] w-full rounded-lg border border-[#E3D2CA] bg-[#FFFDFB] px-3 py-2.5 text-[13px] text-[#2B1B24] transition-colors placeholder:text-[#8A6B79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-1.5 rounded-lg bg-[#FDECEA] px-3 py-2 text-[11px] font-medium leading-relaxed text-[#B3261E]"
          >
            <i className="bi bi-exclamation-circle mt-px leading-none" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}

        <p className="text-[10px] leading-relaxed text-[#7E6270]">
          Demo only — no real appointment is created. Requests stay in this browser session.
        </p>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="min-h-[44px] rounded-lg text-[13px] font-semibold text-[#5E4653] hover:bg-[#F5EDE9] focus-visible:ring-[#7C5067]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="min-h-[44px] rounded-lg bg-[#7C5067] px-5 text-[13px] font-semibold text-white hover:bg-[#6B4358] focus-visible:ring-[#7C5067] focus-visible:ring-offset-[#FFFDFB]"
          >
            Send request
          </Button>
        </div>
      </form>
    </PortalModal>
  );
}

interface QrModalProps {
  url: string;
  onClose: () => void;
}

export function QrModal({ url, onClose }: QrModalProps) {
  return (
    <PortalModal
      title="Scan for mobile"
      subtitle="Point your phone camera at the code to open this customer portal on a mobile device."
      onClose={onClose}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="rounded-2xl border border-[#EEDFD7] bg-white p-4 shadow-sm">
          <QRCodeSVG
            value={url || "https://servisroda.demo/customer"}
            size={188}
            bgColor="#FFFFFF"
            fgColor="#3A2431"
            level="M"
            marginSize={1}
            title="QR code for the customer portal"
          />
        </div>

        <div className="w-full rounded-lg bg-[#FFF4DC] px-3 py-2.5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6A2E]">
            Demo preview
          </p>
          <p className="mt-1 break-all text-[11px] leading-relaxed text-[#6B4A1E]">
            {url || "https://servisroda.demo/customer"}
          </p>
        </div>
      </div>
    </PortalModal>
  );
}

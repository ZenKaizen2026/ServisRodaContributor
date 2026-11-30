"use client";

import { cn } from "@/lib/utils/cn";
import { SamplePreviewBadge } from "@/components/customer/PortalUI";
import type { BookingRequest } from "@/components/customer/customer-portal-data";

const EXAMPLE_STEPS = ["Requested", "Confirmed", "Completed"] as const;

interface PortalBookingsProps {
  requests: BookingRequest[];
  onRequestService: () => void;
}

export function PortalBookings({ requests, onRequestService }: PortalBookingsProps) {
  return (
    <div>
      <header>
        <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#2B1B24] sm:text-[24px]">
          My bookings
        </h2>
        <p className="mt-1 text-[12px] text-[#6F5A66] sm:text-[13px]">
          Keep track of your service requests and past visits.
        </p>
      </header>

      <section
        aria-labelledby="your-requests-title"
        className="mt-6 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]"
      >
        <h3
          id="your-requests-title"
          className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7C5067]"
        >
          Your requests
        </h3>

        {requests.length === 0 ? (
          <div className="mt-3">
            <p className="text-[14px] font-bold text-[#2B1B24]">
              No request sent in this session yet
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#6F5A66]">
              Choose a workshop and send a service request to get started.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {requests.map((request) => (
              <li
                key={request.id}
                className="rounded-lg border border-[#F3E3EB] bg-[#FFF9F5] p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold leading-snug text-[#2B1B24]">
                      {request.service} · {request.workshopName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6F5A66]">
                      Preferred date: {request.date}
                    </p>
                    {request.notes ? (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#6F5A66]">
                        &ldquo;{request.notes}&rdquo;
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F5D3DF] px-2.5 py-1 text-[10px] font-semibold text-[#5E3A4D]">
                    Requested
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="example-status-title" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="example-status-title" className="text-[15px] font-bold text-[#2B1B24]">
            Example booking status
          </h3>
          <SamplePreviewBadge />
        </div>

        <div className="mt-3 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#7C5067]">
              Example only
            </p>
            <span className="rounded-full bg-[#F5D3DF] px-2.5 py-1 text-[10px] font-semibold text-[#5E3A4D]">
              In progress
            </span>
          </div>
          <p className="mt-3 text-[13px] font-bold leading-snug text-[#2B1B24]">
            Routine Service · Riverside Auto Care
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6F5A66]">
            Example timeline showing how a confirmed appointment could appear.
          </p>

          <ol className="mt-6 grid grid-cols-3" aria-label="Example booking progress">
            {EXAMPLE_STEPS.map((label, index) => {
              const done = index < 2;

              return (
                <li key={label} className="relative flex flex-col items-center">
                  {index > 0 ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-[-50%] top-[4px] h-[2px] w-full",
                        index === 1 ? "bg-[#B27E96]" : "bg-[#EBD9E1]"
                      )}
                    />
                  ) : null}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "relative z-10 h-[10px] w-[10px] rounded-full",
                      done ? "bg-[#7C5067]" : "bg-[#E3C8D3]"
                    )}
                  />
                  <span
                    className={cn(
                      "mt-2 text-[10px]",
                      done ? "font-semibold text-[#4A3240]" : "font-medium text-[#8A7380]"
                    )}
                  >
                    {label}
                    <span className="sr-only">{done ? " — completed" : " — pending"}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section aria-labelledby="service-history-title" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="service-history-title" className="text-[15px] font-bold text-[#2B1B24]">
            Service history
          </h3>
          <SamplePreviewBadge />
        </div>

        <div className="mt-3 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#7C5067]">
            Example only · 12 Mar 2025
          </p>
          <p className="mt-2 text-[13px] font-bold text-[#2B1B24]">Oil Change</p>
          <p className="mt-0.5 text-[11px] text-[#6F5A66]">
            Westside Motor Works · 2019 Honda Civic
          </p>
        </div>
      </section>

      <button
        type="button"
        onClick={onRequestService}
        className="mt-7 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FBE3A1] px-5 text-[13px] font-bold text-[#3A2431] shadow-[0_12px_22px_-16px_rgba(74,38,55,0.7)] transition-colors hover:bg-[#F8D98D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F5]"
      >
        Request a service
        <i className="bi bi-arrow-right text-[13px] leading-none" aria-hidden="true" />
      </button>
    </div>
  );
}

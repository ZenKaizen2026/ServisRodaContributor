import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { Service, Workshop } from "@/components/customer/customer-portal-data";

interface SectionHeadingProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  id?: string;
}

export function SectionHeading({ title, actionLabel, onAction, className, id }: SectionHeadingProps) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <h2 id={id} className="text-[20px] font-extrabold tracking-[-0.02em] text-[#2B1B24]">
        {title}
      </h2>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-[12px] font-semibold text-[#6B4257] transition-colors hover:text-[#2B1B24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F5]"
        >
          {actionLabel}
          <i
            className="bi bi-arrow-right text-[13px] leading-none transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>
      ) : null}
    </div>
  );
}

export function SamplePreviewBadge() {
  return (
    <span className="shrink-0 rounded-full bg-[#F5D3DF] px-3 py-1 text-[10px] font-semibold text-[#5E3A4D]">
      Sample preview
    </span>
  );
}

interface FilterPillProps {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}

export function FilterPill({ active, children, onClick }: FilterPillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "min-h-[40px] rounded-full px-4 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F5]",
        active
          ? "bg-[#7C5067] text-white shadow-sm"
          : "border border-[#EADAD3] bg-[#FFFDFB] text-[#5E4653] hover:border-[#D9B9C8] hover:text-[#2B1B24]"
      )}
    >
      {children}
    </button>
  );
}

export function ServiceCard({ service }: { service: Service }) {
  return (
    <article className="rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-4 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)] transition-shadow hover:shadow-[0_14px_30px_-22px_rgba(74,38,55,0.55)]">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#F5D3DF] text-[18px] leading-none"
      >
        {service.icon}
      </span>
      <h3 className="mt-3 text-[13px] font-bold leading-snug text-[#2B1B24]">{service.name}</h3>
      <p className="mt-0.5 text-[11px] font-medium text-[#7E6270]">{service.price}</p>
    </article>
  );
}

interface WorkshopCardProps {
  workshop: Workshop;
  onViewDetails: (workshopId: string) => void;
}

export function WorkshopCard({ workshop, onViewDetails }: WorkshopCardProps) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-4 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)] transition hover:border-[#DDBFCC] hover:shadow-[0_16px_32px_-24px_rgba(74,38,55,0.6)]">
      <div className="flex gap-3.5">
        <span
          aria-hidden="true"
          className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5D3DF] via-[#F9E6EC] to-[#FDF4E7] text-[28px] leading-none"
        >
          {workshop.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-bold leading-snug text-[#2B1B24]">{workshop.name}</h3>
          <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#4A3240]">
            <i
              className="bi bi-star-fill text-[10px] leading-none text-[#B7791F]"
              aria-hidden="true"
            />
            <span>
              {workshop.rating.toFixed(1)} · {workshop.reviews} reviews
            </span>
          </p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-[#6F5A66]">
            <i className="bi bi-geo-alt text-[11px] leading-none" aria-hidden="true" />
            <span>
              {workshop.area} · {workshop.distance}
            </span>
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-[#2F6B4A]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#1F9D63]" />
            {workshop.openToday ? "Open today" : "Closed today"}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end">
        <button
          type="button"
          onClick={() => onViewDetails(workshop.id)}
          className="min-h-[38px] rounded-lg bg-[#7C5067] px-4 text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-[#6B4358] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
        >
          View details
        </button>
      </div>
    </article>
  );
}

interface EmptyResultsProps {
  title: string;
  description: string;
  onReset?: () => void;
}

export function EmptyResults({ title, description, onReset }: EmptyResultsProps) {
  return (
    <div className="rounded-xl border border-dashed border-[#E3CDD6] bg-[#FFFDFB] px-5 py-8 text-center">
      <i
        className="bi bi-search text-[22px] leading-none text-[#B99AA8]"
        aria-hidden="true"
      />
      <p className="mt-2 text-[13px] font-bold text-[#2B1B24]">{title}</p>
      <p className="mx-auto mt-1 max-w-[320px] text-[11px] leading-relaxed text-[#6F5A66]">
        {description}
      </p>
      {onReset ? (
        <button
          type="button"
          onClick={onReset}
          className="mt-3 inline-flex min-h-[38px] items-center rounded-lg border border-[#E3CDD6] bg-white px-3 text-[11px] font-semibold text-[#6B4257] transition-colors hover:bg-[#FFF9F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
        >
          Clear search
        </button>
      ) : null}
    </div>
  );
}

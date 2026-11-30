"use client";

import {
  SectionHeading,
  ServiceCard,
  WorkshopCard,
  EmptyResults,
} from "@/components/customer/PortalUI";
import type {
  BookingSeed,
  Service,
  Workshop,
} from "@/components/customer/customer-portal-data";

interface PortalHomeProps {
  services: Service[];
  workshops: Workshop[];
  hasQuery: boolean;
  onExploreAll: () => void;
  onViewAll: () => void;
  onOpenBooking: (seed?: BookingSeed) => void;
  onClearSearch: () => void;
}

export function PortalHome({
  services,
  workshops,
  hasQuery,
  onExploreAll,
  onViewAll,
  onOpenBooking,
  onClearSearch,
}: PortalHomeProps) {
  return (
    <div>
      <section aria-labelledby="popular-services-title">
        <SectionHeading
          id="popular-services-title"
          title="Popular services"
          actionLabel="Explore all"
          onAction={onExploreAll}
        />

        {services.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <EmptyResults
              title="No services match your search"
              description="Try a different service name, or clear the search to browse everything."
              onReset={onClearSearch}
            />
          </div>
        )}
      </section>

      <div className="mt-7 flex flex-wrap items-center gap-3 rounded-xl bg-[#FEF3D6] p-4">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F5D3DF] text-[18px] leading-none"
        >
          📅
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-[#3A2431]">Stay on top of car care</p>
          <p className="mt-0.5 text-[11px] text-[#6B4A1E]">
            Book a service at a trusted local workshop.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenBooking()}
          className="ml-auto min-h-[38px] rounded-lg border border-[#EADFC8] bg-white px-4 text-[12px] font-bold text-[#4A3240] shadow-sm transition-colors hover:bg-[#FFF9EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FEF3D6]"
        >
          Book
        </button>
      </div>

      <section aria-labelledby="nearby-workshops-title" className="mt-8">
        <SectionHeading
          id="nearby-workshops-title"
          title="Nearby workshops"
          actionLabel="View all"
          onAction={onViewAll}
        />

        {workshops.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {workshops.map((workshop) => (
              <WorkshopCard
                key={workshop.id}
                workshop={workshop}
                onViewDetails={(workshopId) => onOpenBooking({ workshopId })}
              />
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <EmptyResults
              title="No workshops found nearby"
              description="We could not find a workshop for that search. Try another keyword."
              onReset={onClearSearch}
            />
          </div>
        )}
      </section>

      {hasQuery ? (
        <p className="mt-6 text-[11px] leading-relaxed text-[#6F5A66]">
          Showing matches across popular services and nearby workshops.
        </p>
      ) : null}
    </div>
  );
}

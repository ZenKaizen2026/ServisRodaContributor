"use client";

import {
  EmptyResults,
  FilterPill,
  WorkshopCard,
} from "@/components/customer/PortalUI";
import {
  WORKSHOP_FILTERS,
  type BookingSeed,
  type Workshop,
  type WorkshopFilter,
} from "@/components/customer/customer-portal-data";

interface PortalWorkshopsProps {
  workshops: Workshop[];
  filter: WorkshopFilter;
  onFilterChange: (filter: WorkshopFilter) => void;
  hasQuery: boolean;
  onOpenBooking: (seed?: BookingSeed) => void;
  onClearSearch: () => void;
}

export function PortalWorkshops({
  workshops,
  filter,
  onFilterChange,
  hasQuery,
  onOpenBooking,
  onClearSearch,
}: PortalWorkshopsProps) {
  return (
    <div>
      <header>
        <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#2B1B24] sm:text-[24px]">
          Find a workshop
        </h2>
        <p className="mt-1 text-[12px] text-[#6F5A66] sm:text-[13px]">
          Reliable service from skilled mechanics near you.
        </p>
      </header>

      <div
        role="group"
        aria-label="Filter workshops by service"
        className="mt-5 flex flex-wrap gap-2"
      >
        {WORKSHOP_FILTERS.map((option) => (
          <FilterPill
            key={option}
            active={filter === option}
            onClick={() => onFilterChange(option)}
          >
            {option}
          </FilterPill>
        ))}
      </div>

      {workshops.length > 0 ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {workshops.map((workshop) => (
            <WorkshopCard
              key={workshop.id}
              workshop={workshop}
              onViewDetails={(workshopId) => onOpenBooking({ workshopId })}
            />
          ))}
        </div>
      ) : (
        <div className="mt-5">
          <EmptyResults
            title="No workshops match these filters"
            description={
              hasQuery
                ? "Try another workshop name or clear the search to see every workshop."
                : "No workshop offers that service yet. Try another service filter."
            }
            onReset={hasQuery ? onClearSearch : undefined}
          />
        </div>
      )}

      <p className="mt-5 text-[11px] leading-relaxed text-[#6F5A66]">
        Workshop details are sample data for this demo. Sending a request does not create a real
        appointment.
      </p>
    </div>
  );
}

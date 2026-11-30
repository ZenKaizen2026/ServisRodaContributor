"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalHero } from "@/components/customer/PortalHero";
import { PortalHome } from "@/components/customer/PortalHome";
import { PortalWorkshops } from "@/components/customer/PortalWorkshops";
import { PortalBookings } from "@/components/customer/PortalBookings";
import { PortalProfile } from "@/components/customer/PortalProfile";
import {
  PortalMobileDrawer,
  PortalMobileHeader,
  PortalSidebar,
} from "@/components/customer/PortalSidebar";
import { BookingModal, QrModal } from "@/components/customer/PortalModals";
import {
  WORKSHOPS,
  filterServices,
  filterWorkshops,
  formatBookingDate,
  type BookingFormValues,
  type BookingRequest,
  type BookingSeed,
  type PortalTab,
  type WorkshopFilter,
} from "@/components/customer/customer-portal-data";
import {
  clearAllDemoSession,
  usePreviewSession,
} from "@/components/customer/trial-data";

export function CustomerPortal() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PortalTab>("home");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<WorkshopFilter>("All workshops");
  const [requests, setRequests] = useState<BookingRequest[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingSeed, setBookingSeed] = useState<BookingSeed>({});
  const [qrOpen, setQrOpen] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const previewProfile = usePreviewSession();

  const customerName = previewProfile?.name ?? "Alex Morgan";

  const normalizedQuery = query.trim();

  const filteredServices = useMemo(() => filterServices(query), [query]);
  const searchedWorkshops = useMemo(() => filterWorkshops(query), [query]);
  const filteredWorkshops = useMemo(
    () =>
      filter === "All workshops"
        ? searchedWorkshops
        : searchedWorkshops.filter((workshop) => workshop.services.includes(filter)),
    [filter, searchedWorkshops]
  );
  const homeWorkshops = useMemo(() => searchedWorkshops.slice(0, 2), [searchedWorkshops]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 7000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleNavigate = useCallback((tab: PortalTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openBooking = useCallback((seed: BookingSeed = {}) => {
    setBookingSeed(seed);
    setBookingOpen(true);
  }, []);

  const openQr = useCallback(() => {
    setQrUrl(window.location.href);
    setQrOpen(true);
  }, []);

  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const openMobileNav = useCallback(() => setMobileNavOpen(true), []);
  const clearSearch = useCallback(() => setQuery(""), []);

  const handleLogout = useCallback(() => {
    clearAllDemoSession();
    router.push("/login");
  }, [router]);

  const handleBookingSubmit = useCallback(
    (values: BookingFormValues) => {
      const workshop = WORKSHOPS.find((item) => item.id === values.workshopId) ?? WORKSHOPS[0];
      if (!workshop) return;

      const request: BookingRequest = {
        id: `req-${Date.now()}`,
        workshopId: workshop.id,
        workshopName: workshop.name,
        service: values.service,
        date: formatBookingDate(values.date),
        notes: values.notes.trim(),
        createdAt: new Date().toISOString(),
      };

      setRequests((previous) => [request, ...previous]);
      setBookingOpen(false);
      setNotice(`Request sent to ${workshop.name}. The workshop will confirm your appointment.`);
      handleNavigate("bookings");
    },
    [handleNavigate]
  );

  return (
    <div className="min-h-screen bg-[#FFF9F5] text-[#2B1B24] lg:pl-[215px]">
      <PortalSidebar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        customerName={customerName}
      />

      <PortalMobileHeader onOpenMenu={openMobileNav} menuOpen={mobileNavOpen} />
      <PortalMobileDrawer
        open={mobileNavOpen}
        onClose={closeMobileNav}
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        customerName={customerName}
      />

      <div className="flex min-h-screen flex-col">
        <PortalHero
          customerName={customerName}
          onOpenQr={openQr}
          onOpenProfile={() => handleNavigate("profile")}
        />

        <main id="main-content" className="flex-1 pb-14">
          <div className="mx-auto w-full max-w-[880px] px-4 sm:px-6 lg:px-10">
            <form
              role="search"
              onSubmit={(event) => event.preventDefault()}
              className="relative z-10 -mt-[26px]"
            >
              <label htmlFor="portal-search" className="sr-only">
                Search workshops or services
              </label>
              <div className="relative">
                <i
                  className="bi bi-search pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] leading-none text-[#8A6B79]"
                  aria-hidden="true"
                />
                <input
                  id="portal-search"
                  type="search"
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search workshops or services..."
                  className="h-[52px] w-full rounded-xl border border-[#EEDFD7] bg-white pl-11 pr-12 text-[14px] text-[#2B1B24] shadow-[0_12px_30px_-20px_rgba(74,38,55,0.5)] transition-shadow placeholder:text-[#8A6B79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F5]"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7E6270] transition-colors hover:bg-[#F5EDE9] hover:text-[#2B1B24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]"
                  >
                    <i className="bi bi-x-lg text-[13px] leading-none" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </form>

            {notice ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 flex items-start gap-3 rounded-xl border border-[#CBE3D2] bg-[#F1F8F3] p-3.5"
              >
                <i
                  className="bi bi-check-circle-fill mt-0.5 text-base leading-none text-[#2F7A4C]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold text-[#245B39]">Request received (demo)</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#3D7052]">{notice}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Dismiss notification"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#3D7052] transition-colors hover:bg-[#E3F0E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F7A4C]"
                >
                  <i className="bi bi-x-lg text-[12px] leading-none" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {normalizedQuery && (activeTab === "home" || activeTab === "workshops") ? (
              <p className="mt-4 text-[11px] font-medium text-[#6F5A66]">
                Showing results for{" "}
                <span className="font-bold text-[#2B1B24]">&ldquo;{normalizedQuery}&rdquo;</span>
              </p>
            ) : null}

            <div className="pt-7">
              {activeTab === "home" ? (
                <PortalHome
                  services={filteredServices}
                  workshops={homeWorkshops}
                  hasQuery={Boolean(normalizedQuery)}
                  onExploreAll={() => handleNavigate("workshops")}
                  onViewAll={() => handleNavigate("workshops")}
                  onOpenBooking={openBooking}
                  onClearSearch={clearSearch}
                />
              ) : null}

              {activeTab === "workshops" ? (
                <PortalWorkshops
                  workshops={filteredWorkshops}
                  filter={filter}
                  onFilterChange={setFilter}
                  hasQuery={Boolean(normalizedQuery)}
                  onOpenBooking={openBooking}
                  onClearSearch={clearSearch}
                />
              ) : null}

              {activeTab === "bookings" ? (
                <PortalBookings
                  requests={requests}
                  onRequestService={() => openBooking()}
                />
              ) : null}

              {activeTab === "profile" ? (
                <PortalProfile previewProfile={previewProfile} onLogout={handleLogout} />
              ) : null}
            </div>
          </div>
        </main>

        <footer className="border-t border-[#EEDFD7] px-4 py-5 text-center text-[11px] text-[#7E6270] sm:px-6 lg:px-10">
          ServisRoda customer portal · Demo data only
        </footer>
      </div>

      {bookingOpen ? (
        <BookingModal
          seed={bookingSeed}
          onClose={() => setBookingOpen(false)}
          onSubmit={handleBookingSubmit}
        />
      ) : null}

      {qrOpen ? <QrModal url={qrUrl} onClose={() => setQrOpen(false)} /> : null}
    </div>
  );
}

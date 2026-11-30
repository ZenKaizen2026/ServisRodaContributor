"use client";

interface PortalHeroProps {
  customerName?: string;
  onOpenQr: () => void;
  onOpenProfile: () => void;
}

export function PortalHero({
  customerName = "Alex Morgan",
  onOpenQr,
  onOpenProfile,
}: PortalHeroProps) {
  const firstName = customerName.trim().split(/\s+/)[0] || "Alex";
  const initial = firstName.charAt(0).toUpperCase() || "A";

  return (
    <section
      aria-labelledby="portal-hero-title"
      className="relative isolate overflow-hidden rounded-b-[28px] bg-gradient-to-br from-[#684056] via-[#72485E] to-[#7C5067] px-5 pb-14 pt-16 text-white sm:px-8 sm:pb-16 sm:pt-20 lg:px-10 lg:pb-20 lg:pt-14 w-full"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-white/[0.06] blur-2xl"
      />

      <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-5 lg:right-8 lg:top-6">
        <button
          type="button"
          onClick={onOpenQr}
          aria-label="Scan for mobile"
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/40 bg-white/5 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#684056]"
        >
          <i className="bi bi-qr-code text-[14px] leading-none" aria-hidden="true" />
          <span className="hidden sm:inline">Scan for mobile</span>
        </button>
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={`Open ${customerName} profile`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F8DEA4] text-[13px] font-extrabold text-[#3A2431] ring-2 ring-white/20 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#684056]"
        >
          {initial}
        </button>
      </div>

      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/90 sm:text-[11px]">
        Good morning, {firstName} <span aria-hidden="true">👋</span>
      </p>
      <h1
        id="portal-hero-title"
        className="mt-2 max-w-[360px] text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-white text-balance sm:text-[30px] lg:text-[32px]"
      >
        Your vehicles deserves the best care.
      </h1>
      <p className="mt-3 max-w-[420px] text-[12px] leading-relaxed text-white/90 sm:text-[13px]">
        Find trusted workshops and book your next service in minutes.
      </p>
    </section>
  );
}

import { BrandLogo } from "@/components/layout/BrandLogo";
import { CustomerLoginForm } from "@/components/customer/CustomerLoginForm";

const FEATURES = [
  {
    icon: "bi-shield-check",
    title: "Verified workshops",
    description: "Vetted mechanics and transparent pricing, every time.",
  },
  {
    icon: "bi-calendar2-check",
    title: "Book in minutes",
    description: "Choose a service and a slot that fits around your day.",
  },
  {
    icon: "bi-broadcast",
    title: "Live service tracking",
    description: "Follow every step from request to pickup in real time.",
  },
] as const;

export function CustomerLogin() {
  return (
    <main
      id="main-content"
      className="min-h-screen bg-[#FFF9F5] lg:grid lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]"
    >
      {/* Brand panel */}
      <section className="relative isolate overflow-hidden border-b border-[#F3D98F]/60 bg-[#7C5067] px-5 pb-24 pt-6 text-white sm:px-8 sm:pb-28 sm:pt-8 lg:flex lg:min-h-screen lg:flex-col lg:border-b-0 lg:border-r lg:px-12 lg:pb-10 lg:pt-10 xl:px-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-28 -top-28 h-[22rem] w-[22rem] rounded-full bg-[#F5D3DF]/10 blur-3xl" />
          <div className="absolute -bottom-40 -left-24 h-[26rem] w-[26rem] rounded-full bg-[#F8DEA4]/10 blur-3xl" />
          <div className="absolute right-10 top-1/3 h-40 w-40 rounded-full border border-white/5" />
        </div>

        <div className="relative z-10 flex flex-1 flex-col">
          <header className="flex items-center justify-between gap-3">
            {/* Use the design's lighter gold so the wordmark accent keeps WCAG contrast on burgundy. */}
            <BrandLogo
              theme="dark"
              variant="iconOnly"
              wordmarkClassName="[&>span>span]:text-[#F8DEA4]"
            />
            <span className="hidden rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white sm:inline-flex">
              Demo
            </span>
          </header>

          <div className="mt-10 sm:mt-12 lg:my-auto lg:py-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F5D3DF]">
              Welcome back <span aria-hidden="true">👋</span>
            </p>

            <h1 className="mt-3 max-w-[13ch] text-[2.35rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-white text-balance sm:text-5xl lg:text-[3.35rem]">
              Your vehicles deserves the best care.
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#F7E9EE] text-pretty sm:text-base">
              Find trusted workshops and book your next service in minutes. Sign in to pick up
              where you left off.
            </p>

            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-[#F5D3DF] sm:hidden">
              <span className="inline-flex items-center gap-1.5">
                <i className="bi bi-shield-check" aria-hidden="true" /> Verified
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <i className="bi bi-calendar2-check" aria-hidden="true" /> Quick booking
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <i className="bi bi-broadcast" aria-hidden="true" /> Live tracking
              </span>
            </p>

            <ul className="mt-8 hidden max-w-md gap-3 sm:grid">
              {FEATURES.map((feature) => (
                <li
                  key={feature.title}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3 backdrop-blur-sm"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5D3DF]/15 text-[#F5D3DF]">
                    <i className={`bi ${feature.icon} text-base leading-none`} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{feature.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/90">
                      {feature.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-8 hidden max-w-md rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-sm lg:block">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5D3DF]">
                  Next service
                </p>
                <span className="rounded-full bg-[#F5D3DF] px-2.5 py-1 text-[10px] font-bold text-[#6B4257]">
                  Confirmed
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-white">
                Routine Service · Riverside Auto Care
              </p>
              <p className="mt-1 text-xs text-white/90">Sat, 6 Dec · 09:00 · 2019 Honda Civic</p>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-white/90">
                  <i className="bi bi-geo-alt" aria-hidden="true" /> River District · 1.2 mi
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F8DEA4]">
                  <i className="bi bi-star-fill" aria-hidden="true" /> 4.9
                </span>
              </div>
            </div>
          </div>

          <footer className="mt-10 hidden items-center justify-between gap-4 border-t border-white/10 pt-5 text-[11px] text-white/90 lg:flex">
            <span>&copy; 2026 ServisRoda</span>
            <span className="inline-flex items-center gap-1.5">
              <i className="bi bi-shield-check" aria-hidden="true" /> Trusted by 120+ local workshops
            </span>
          </footer>
        </div>
      </section>

      {/* Form panel */}
<section className="relative flex justify-center px-4 pb-10 sm:px-6 lg:min-h-screen lg:items-center lg:px-10 lg:py-14 xl:px-16">
        <div className="relative z-10 -mt-10 w-full max-w-[468px] sm:-mt-14 lg:mt-0">
          <CustomerLoginForm />

          <div className="mt-4 rounded-2xl border border-[#EEDFD7] bg-[#FFFDFB] p-4 shadow-[0_10px_24px_-18px_rgba(74,38,55,0.35)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#2B1B24]">
                  Don&apos;t want to sign in yet?
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#766770]">
                  Browse workshops, start a 24-hour trial, or open a quick preview without creating a full account.
                </p>
              </div>
              <a
                href="/trial"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#7C5067] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#684056] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
              >
                <span>Try 24-hour trial</span>
                <i className="bi bi-arrow-right text-xs leading-none" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

"use client";

import { BrandLogo } from "@/components/layout/BrandLogo";

export function TrialHero() {
  return (
    <section
      aria-labelledby="trial-hero-title"
      className="relative isolate overflow-hidden rounded-b-[28px] bg-gradient-to-br from-[#7C5067] via-[#764B61] to-[#684056] px-5 pb-14 pt-10 text-white sm:px-8 sm:pb-20 sm:pt-12 lg:px-16 lg:pb-24 lg:pt-16"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-white/[0.05] blur-2xl"
      />

      <div className="hidden sm:block">
        <BrandLogo
          theme="dark"
          size="md"
          variant="iconOnly"
          wordmarkClassName="[&>span>span]:text-[18px] [&>span>span]:text-white"
        />
      </div>

      <p className="mt-0 text-[10px] font-bold uppercase tracking-[0.2em] text-white/90 sm:mt-12 sm:text-[11px]">
        SERVISRODA · VEHICLE CARE
      </p>
      <h1
        id="trial-hero-title"
        className="mt-2.5 max-w-[580px] text-[30px] font-extrabold leading-[1.12] tracking-[-0.025em] text-white text-balance sm:text-[34px] lg:text-[36px]"
      >
        Your vehicles deserves the best care.
      </h1>
      <p className="mt-4 max-w-[540px] text-[13px] leading-relaxed text-white/90 sm:text-[14px]">
        Find trusted workshops and book your next service in minutes.
      </p>
    </section>
  );
}

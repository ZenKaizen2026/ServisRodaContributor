"use client";

import { useEffect, useRef } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { cn } from "@/lib/utils/cn";
import { TRIAL_NAV_ITEMS, type TrialView } from "@/components/customer/trial-data";

const TAGLINE = "The easier way to keep your wheels moving.";

interface TrialNavListProps {
  activeView: TrialView;
  onNavigate: (view: TrialView) => void;
}

function TrialNavList({ activeView, onNavigate }: TrialNavListProps) {
  return (
    <nav aria-label="Customer trial" className="flex flex-col gap-2">
      {TRIAL_NAV_ITEMS.map((item) => {
        const active = item.id === activeView;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]",
              active
                ? "bg-[#F5D3DF] font-bold text-[#2B1B24] shadow-sm"
                : "font-medium text-white/90 hover:bg-white/10 hover:text-white"
            )}
          >
            <i className={cn("bi leading-none", item.icon, "text-[18px]")} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface TrialSidebarProps extends TrialNavListProps {
  className?: string;
}

export function TrialSidebar({ activeView, onNavigate, className }: TrialSidebarProps) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden w-[215px] flex-col bg-[#6D435A] px-3 pb-7 pt-6 lg:flex",
        className
      )}
    >
      <div className="px-1.5">
        <BrandLogo
          theme="dark"
          size="md"
          variant="iconOnly"
          wordmarkClassName="[&>span>span]:text-[18px] [&>span>span]:text-white"
        />
      </div>

      <div className="mt-12">
        <TrialNavList activeView={activeView} onNavigate={onNavigate} />
      </div>

      <div className="mt-auto pt-6">
        <p className="px-1.5 text-[13px] leading-relaxed text-white/85">{TAGLINE}</p>
      </div>
    </aside>
  );
}

interface TrialMobileHeaderProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
}

export function TrialMobileHeader({ onOpenMenu, menuOpen }: TrialMobileHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 bg-[#6D435A] px-4 lg:hidden">
      <BrandLogo
        theme="dark"
        size="sm"
        variant="iconOnly"
        wordmarkClassName="[&>span>span]:text-[18px] [&>span>span]:text-white"
      />
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation menu"
        aria-expanded={menuOpen}
        aria-controls="trial-mobile-drawer"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]"
      >
        <i className="bi bi-list text-2xl leading-none" aria-hidden="true" />
      </button>
    </header>
  );
}

interface TrialMobileDrawerProps extends TrialNavListProps {
  open: boolean;
  onClose: () => void;
}

export function TrialMobileDrawer({
  open,
  onClose,
  activeView,
  onNavigate,
}: TrialMobileDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        className="absolute inset-0 bg-[#2B1B24]/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        id="trial-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Customer trial navigation"
        className="absolute inset-y-0 left-0 flex w-[270px] max-w-[86vw] flex-col bg-[#6D435A] px-3 pb-7 pt-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <BrandLogo
            theme="dark"
            size="sm"
            variant="iconOnly"
            wordmarkClassName="[&>span>span]:text-[18px] [&>span>span]:text-white"
          />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]"
          >
            <i className="bi bi-x-lg text-[15px] leading-none" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8">
          <TrialNavList activeView={activeView} onNavigate={onNavigate} />
        </div>

        <div className="mt-auto pt-6">
          <p className="px-1.5 text-[13px] leading-relaxed text-white/85">{TAGLINE}</p>
        </div>
      </div>
    </div>
  );
}

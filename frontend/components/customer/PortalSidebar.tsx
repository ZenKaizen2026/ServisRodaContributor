"use client";

import { useEffect, useRef } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { cn } from "@/lib/utils/cn";
import { NAV_ITEMS, type PortalTab } from "@/components/customer/customer-portal-data";

interface NavListProps {
  activeTab: PortalTab;
  onNavigate: (tab: PortalTab) => void;
}

function NavList({ activeTab, onNavigate }: NavListProps) {
  return (
    <nav aria-label="Customer portal" className="flex flex-col gap-1.5">
      {NAV_ITEMS.map((item) => {
        const active = item.id === activeTab;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]",
              active
                ? "bg-[#F5D3DF] font-bold text-[#2B1B24] shadow-sm"
                : "font-medium text-white/90 hover:bg-white/10 hover:text-white"
            )}
          >
            <i className={cn("bi leading-none", item.icon, "text-[17px]")} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface PortalSidebarProps extends NavListProps {
  className?: string;
  customerName?: string;
  onLogout?: () => void;
}

export function PortalSidebar({
  activeTab,
  onNavigate,
  className,
  customerName = "Alex Morgan",
  onLogout,
}: PortalSidebarProps) {
  const firstName = customerName.trim().split(/\s+/)[0] || "Alex";

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden w-[215px] flex-col border-r-[3px] border-[#E5C88B] bg-[#6D435A] px-3 pb-6 pt-4 lg:flex",
        className
      )}
    >
      <div className="rounded-xl bg-white/[0.06] px-2.5 py-3">
        <BrandLogo
          theme="dark"
          size="md"
          variant="iconOnly"
          wordmarkClassName="[&>span>span]:text-[#F8DEA4]"
        />
      </div>

      <div className="mt-6">
        <NavList activeTab={activeTab} onNavigate={onNavigate} />
      </div>

      <div className="mt-auto border-t border-white/20 pt-4">
        <p className="px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
          Demo session
        </p>
        <p className="mt-1 px-1 text-[11px] text-white/90">Signed in as {firstName}</p>
        {onLogout ? (
          <button
            type="button"
            onClick={onLogout}
            className="mt-2 px-1 w-full flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]"
          >
            <i className="bi bi-box-arrow-right leading-none" aria-hidden="true" />
            Logout / Switch account
          </button>
        ) : null}
      </div>
    </aside>
  );
}

interface PortalMobileHeaderProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
}

export function PortalMobileHeader({ onOpenMenu, menuOpen }: PortalMobileHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b-[3px] border-[#E5C88B] bg-[#6D435A] px-4 lg:hidden">
      <BrandLogo
        theme="dark"
        size="sm"
        variant="iconOnly"
        wordmarkClassName="[&>span>span]:text-[#F8DEA4]"
      />
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation menu"
        aria-expanded={menuOpen}
        aria-controls="portal-mobile-drawer"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]"
      >
        <i className="bi bi-list text-2xl leading-none" aria-hidden="true" />
      </button>
    </header>
  );
}

interface PortalMobileDrawerProps extends NavListProps {
  open: boolean;
  onClose: () => void;
  customerName?: string;
  onLogout?: () => void;
}

export function PortalMobileDrawer({
  open,
  onClose,
  activeTab,
  onNavigate,
  customerName = "Alex Morgan",
  onLogout,
}: PortalMobileDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const firstName = customerName.trim().split(/\s+/)[0] || "Alex";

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
        id="portal-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Customer portal navigation"
        className="absolute inset-y-0 left-0 flex w-[270px] max-w-[86vw] flex-col border-r-[3px] border-[#E5C88B] bg-[#6D435A] px-3 pb-6 pt-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <BrandLogo
            theme="dark"
            size="sm"
            variant="iconOnly"
            wordmarkClassName="[&>span>span]:text-[#F8DEA4]"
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

        <div className="mt-6">
          <NavList activeTab={activeTab} onNavigate={onNavigate} />
        </div>

        <div className="mt-auto border-t border-white/20 pt-4">
          <p className="px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
            Demo session
          </p>
          <p className="mt-1 px-1 text-[11px] text-white/90">Signed in as {firstName}</p>
          {onLogout ? (
            <button
              type="button"
              onClick={() => { onClose(); onLogout(); }}
              className="mt-2 px-1 w-full flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#6D435A]"
            >
              <i className="bi bi-box-arrow-right leading-none" aria-hidden="true" />
              Logout / Switch account
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

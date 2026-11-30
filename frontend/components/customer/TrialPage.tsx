"use client";

import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TrialHero } from "@/components/customer/TrialHero";
import {
  TrialMobileDrawer,
  TrialMobileHeader,
  TrialSidebar,
} from "@/components/customer/TrialSidebar";
import { TrialVerifyView } from "@/components/customer/TrialVerifyView";
import { TrialAccountView } from "@/components/customer/TrialAccountView";
import {
  PREVIEW_SESSION_KEY,
  TRIAL_DURATION_MS,
  TRIAL_SESSION_KEY,
  saveSessionValue,
  usePreviewSession,
  type PreviewProfileInput,
  type TrialView,
} from "@/components/customer/trial-data";

export function TrialPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<TrialView>(() =>
    searchParams.get("tab") === "account" ? "account" : "trial"
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const existingPreview = usePreviewSession();

  const handleNavigate = useCallback((next: TrialView) => {
    setView(next);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const openMobileNav = useCallback(() => setMobileNavOpen(true), []);

  const handleActivated = useCallback(
    (code: string) => {
      const now = Date.now();
      saveSessionValue(TRIAL_SESSION_KEY, {
        type: "trial",
        code,
        activatedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + TRIAL_DURATION_MS).toISOString(),
      });
      router.push("/customer");
    },
    [router]
  );

  const handlePreviewCreated = useCallback(
    (profile: PreviewProfileInput) => {
      saveSessionValue(PREVIEW_SESSION_KEY, {
        ...profile,
        createdAt: new Date().toISOString(),
      });
      router.push("/customer");
    },
    [router]
  );

  const continueToPreview = useCallback(() => router.push("/customer"), [router]);

  return (
    <div className="min-h-screen bg-[#FFF9F5] text-[#2B1B24] lg:pl-[215px]">
      <TrialSidebar activeView={view} onNavigate={handleNavigate} />
      <TrialMobileHeader onOpenMenu={openMobileNav} menuOpen={mobileNavOpen} />
      <TrialMobileDrawer
        open={mobileNavOpen}
        onClose={closeMobileNav}
        activeView={view}
        onNavigate={handleNavigate}
      />

      <div className="flex min-h-screen flex-col">
        <TrialHero />

        <main id="main-content" className="flex-1">
          <p className="sr-only" aria-live="polite">
            {view === "trial" ? "Trial view" : "Account view"}
          </p>
          <div className="px-4 pb-16 pt-9 sm:px-6 sm:pt-12 lg:px-16 lg:pb-24 lg:pt-14">
            <div className="mx-auto w-full max-w-[1040px]">
              {view === "trial" ? (
                <TrialVerifyView onActivated={handleActivated} />
              ) : (
                <TrialAccountView
                  existingPreview={existingPreview}
                  onPreviewCreated={handlePreviewCreated}
                  onContinue={continueToPreview}
                />
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

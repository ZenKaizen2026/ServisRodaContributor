"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Calendar,
  Car,
  ClipboardList,
  LayoutGrid,
  LogOut,
  Menu,
  Settings,
  SlidersHorizontal,
  Sparkles,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";
import {
  clearAdminSession,
  readAdminSession,
} from "@/lib/data/admin-auth";
import {
  ADMIN_COPY,
  ALL_REQUEST_STATUSES,
  INITIAL_ACTIVITIES,
  INITIAL_CUSTOMERS,
  INITIAL_REQUESTS,
  INITIAL_SERVICES,
  INITIAL_STAFF,
  INITIAL_VEHICLES,
  INITIAL_WORKSHOPS,
  formatAdminCurrency,
  type AdminCurrency,
  type AdminLanguage,
  type AdminSectionId,
  type AdminServiceItem,
  type AdminServiceRequest,
  type AdminStaffMember,
  type RequestStatus,
} from "@/lib/data/admin-mock";
import { PriorityPill, RequestStatusPill } from "@/components/admin/AdminBadges";
import { AdminModal } from "@/components/admin/AdminModal";
import { DashboardSection } from "@/components/admin/sections/DashboardSection";
import { RequestsSection } from "@/components/admin/sections/RequestsSection";
import {
  CustomersSection,
  ServicesSection,
  VehiclesSection,
  WorkshopsSection,
} from "@/components/admin/sections/DirectorySections";
import {
  ReportsSection,
  ScheduleSection,
  SettingsSection,
  StaffSection,
} from "@/components/admin/sections/OperationsSections";

const NAV_ICONS: {
  id: AdminSectionId;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", icon: LayoutGrid },
  { id: "requests", icon: ClipboardList },
  { id: "customers", icon: Users },
  { id: "vehicles", icon: Car },
  { id: "workshops", icon: Wrench },
  { id: "services", icon: SlidersHorizontal },
  { id: "schedule", icon: Calendar },
  { id: "reports", icon: BarChart3 },
  { id: "staff", icon: UserCog },
  { id: "settings", icon: Settings },
];

const ADMIN_PREFS_KEY = "servisroda_admin_prefs_v1";

export function AdminConsole() {
  const router = useRouter();
  const [sessionReady, setSessionReady] = useState(false);
  const [activeSection, setActiveSection] = useState<AdminSectionId>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [language, setLanguage] = useState<AdminLanguage>("en");
  const [currency, setCurrency] = useState<AdminCurrency>("USD");
  const [adminProfile, setAdminProfile] = useState({
    displayName: "Avery Brooks",
    email: "avery@servisroda.example",
  });
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [requests, setRequests] = useState<AdminServiceRequest[]>(INITIAL_REQUESTS);
  const [services, setServices] = useState<AdminServiceItem[]>(INITIAL_SERVICES);
  const [staff, setStaff] = useState<AdminStaffMember[]>(INITIAL_STAFF);
  const [selectedRequest, setSelectedRequest] = useState<AdminServiceRequest | null>(null);

  // Verify admin session & hydrate persisted workspace preferences asynchronously on client
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const session = readAdminSession();
      if (!session) {
        router.replace("/admin/login");
        return;
      }

      let resolvedProfile = {
        displayName: session.displayName,
        email: session.email,
      };

      try {
        const raw = window.localStorage.getItem(ADMIN_PREFS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            language?: AdminLanguage;
            currency?: AdminCurrency;
            profile?: { displayName?: string; email?: string };
          };
          if (parsed.language === "en" || parsed.language === "id") {
            setLanguage(parsed.language);
          }
          if (parsed.currency === "USD" || parsed.currency === "IDR") {
            setCurrency(parsed.currency);
          }
          if (parsed.profile?.displayName && parsed.profile?.email) {
            resolvedProfile = {
              displayName: parsed.profile.displayName,
              email: parsed.profile.email,
            };
          }
        }
      } catch {
        // Ignore malformed localStorage
      }

      setAdminProfile(resolvedProfile);
      setStaff((prev) =>
        prev.map((m) =>
          m.id === "st1"
            ? { ...m, name: resolvedProfile.displayName, email: resolvedProfile.email }
            : m,
        ),
      );
      setSessionReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  function persistPrefs(next: {
    language: AdminLanguage;
    currency: AdminCurrency;
    profile: { displayName: string; email: string };
  }) {
    try {
      window.localStorage.setItem(ADMIN_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  function handleLanguageChange(nextLang: AdminLanguage) {
    setLanguage(nextLang);
    persistPrefs({ language: nextLang, currency, profile: adminProfile });
  }

  function handleCurrencyChange(nextCurr: AdminCurrency) {
    setCurrency(nextCurr);
    persistPrefs({ language, currency: nextCurr, profile: adminProfile });
  }

  function handleSaveProfile(nextProfile: { displayName: string; email: string }) {
    setAdminProfile(nextProfile);
    persistPrefs({ language, currency, profile: nextProfile });
    // Keep Super Admin entry in Staff & admins in sync
    setStaff((prev) =>
      prev.map((m) =>
        m.id === "st1"
          ? {
              ...m,
              name: nextProfile.displayName,
              email: nextProfile.email,
              lastActivity: formatCurrentActivity(language),
            }
          : m,
      ),
    );
  }

  function handleConfirmLogout() {
    clearAdminSession();
    setLogoutModalOpen(false);
    router.replace("/admin/login");
  }

  const avatarInitial = (adminProfile.displayName.trim()[0] ?? "A").toUpperCase();
  const isId = language === "id";
  const copy = ADMIN_COPY[language];
  const currentMeta = copy.nav[activeSection];

  function handleStatusChange(id: string, nextStatus: RequestStatus) {
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)),
    );
    setSelectedRequest((prev) => (prev && prev.id === id ? { ...prev, status: nextStatus } : prev));
  }

  function handleToggleArchiveService(id: string) {
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  }

  function handleAddService(service: Omit<AdminServiceItem, "id" | "active" | "icon">) {
    const next: AdminServiceItem = {
      ...service,
      id: `s-${Date.now()}`,
      active: true,
      icon:
        service.category === "Tires"
          ? "tire"
          : service.category === "Electrical"
            ? "bolt"
            : "gear",
    };
    setServices((prev) => [next, ...prev]);
  }

  function formatCurrentActivity(lang: AdminLanguage): string {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const dayPrefix = lang === "id" ? "Hari ini" : "Today";
    return `${dayPrefix}, ${hh}:${mm}`;
  }

  function handleToggleStaffActive(id: string) {
    setStaff((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const nextActive = !m.active;
        return {
          ...m,
          active: nextActive,
          lastActivity: nextActive ? formatCurrentActivity(language) : m.lastActivity,
        };
      }),
    );
  }

  function handleInviteStaff(member: {
    name: string;
    email: string;
    role: AdminStaffMember["role"];
  }) {
    const next: AdminStaffMember = {
      id: `st-${Date.now()}`,
      name: member.name,
      email: member.email,
      role: member.role,
      lastActivity: formatCurrentActivity(language),
      active: true,
    };
    setStaff((prev) => [...prev, next]);
  }

  function selectSection(id: AdminSectionId) {
    setActiveSection(id);
    setMobileMenuOpen(false);
  }

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDFBF7] text-xs font-medium text-[#7C6873]">
        {isId ? "Memverifikasi sesi admin..." : "Verifying admin session..."}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FDFBF7] text-[#3B2633]">
      <style>{`
        @keyframes adminCardEnter {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes adminModalEnter {
          from {
            opacity: 0;
            transform: scale(0.96) translateY(8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        .admin-card-enter {
          animation: adminCardEnter 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .admin-modal-enter {
          animation: adminModalEnter 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .admin-card-enter,
          .admin-modal-enter {
            animation: none;
          }
        }
      `}</style>

      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between bg-[#5B3E4F] px-3 py-5 text-white lg:flex">
        <div>
          <div className="mb-7 flex items-center gap-2.5 px-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#D94F5C] text-white">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-extrabold tracking-tight" translate="no">
              ServisRoda
            </span>
            <span className="text-[10px] font-bold tracking-wider text-[#F4CE6A]">ADMIN</span>
          </div>

          <nav aria-label="Admin navigation" className="space-y-1">
            {NAV_ICONS.map(({ id, icon: Icon }) => {
              const isActive = id === activeSection;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectSection(id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CE6A] ${
                    isActive
                      ? "bg-white text-[#3B2633] shadow-sm"
                      : "text-[#D7C4CF] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.nav[id].label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/10 px-2.5 pt-4">
          <div className="min-w-0 text-[11px] leading-relaxed text-[#C4AEBA]">
            <p className="truncate font-semibold text-white">{adminProfile.displayName}</p>
            <p className="truncate text-[#DECED7]">{adminProfile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="flex w-full items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-[#FBEAE8] transition hover:bg-[#D94F5C] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CE6A]"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? "Keluar" : "Log out"}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#24161F]/40 backdrop-blur-[3px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col justify-between bg-[#5B3E4F] px-3 py-5 text-white shadow-xl">
            <div>
              <div className="mb-6 flex items-center justify-between px-2.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D94F5C] text-white">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-extrabold" translate="no">
                    ServisRoda
                  </span>
                  <span className="text-[10px] font-bold text-[#F4CE6A]">ADMIN</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/10"
                  aria-label="Close navigation"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ICONS.map(({ id, icon: Icon }) => {
                  const isActive = id === activeSection;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => selectSection(id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                        isActive
                          ? "bg-white text-[#3B2633]"
                          : "text-[#D7C4CF] hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{copy.nav[id].label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-3 border-t border-white/10 px-2.5 pt-4">
              <div className="min-w-0 text-[11px] text-[#C4AEBA]">
                <p className="truncate font-semibold text-white">{adminProfile.displayName}</p>
                <p className="truncate text-[#DECED7]">{adminProfile.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLogoutModalOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-[#FBEAE8] transition hover:bg-[#D94F5C] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isId ? "Keluar" : "Log out"}</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Curved Plum Hero Header */}
        <header className="rounded-b-[28px] bg-[#7B5267] px-5 pb-20 pt-5 text-white sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-[#F4CE6A] sm:inline-flex">
                {language.toUpperCase()} · {currency}
              </span>
              <button
                type="button"
                onClick={() => selectSection("requests")}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CE6A]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F4CE6A]" />
              </button>
              <button
                type="button"
                onClick={() => selectSection("settings")}
                title={`${adminProfile.displayName} (${adminProfile.email})`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F4CE6A] text-xs font-extrabold text-[#3B2633] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Admin profile"
              >
                {avatarInitial}
              </button>
            </div>
          </div>

          <div className="mt-5 max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F4CE6A]">
              {copy.eyebrow}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {currentMeta.title}
            </h1>
            <p className="mt-1.5 text-sm text-[#EDE2E8]">{currentMeta.subtitle}</p>
          </div>
        </header>

        {/* Overlapping Section Canvas */}
        <main id="main-content" className="-mt-12 flex-1 px-5 pb-12 sm:px-8">
          <div className="mx-auto max-w-[1400px]">
            {activeSection === "dashboard" ? (
              <DashboardSection
                requests={requests}
                customersCount={INITIAL_CUSTOMERS.length}
                workshopsCount={INITIAL_WORKSHOPS.length}
                activities={INITIAL_ACTIVITIES}
                language={language}
                currency={currency}
                onNavigate={selectSection}
                onSelectRequest={setSelectedRequest}
              />
            ) : null}

            {activeSection === "requests" ? (
              <RequestsSection
                requests={requests}
                catalogServices={services}
                language={language}
                onSelectRequest={setSelectedRequest}
              />
            ) : null}

            {activeSection === "customers" ? (
              <div className="pt-14">
                <CustomersSection customers={INITIAL_CUSTOMERS} currency={currency} />
              </div>
            ) : null}

            {activeSection === "vehicles" ? (
              <div className="pt-14">
                <VehiclesSection vehicles={INITIAL_VEHICLES} />
              </div>
            ) : null}

            {activeSection === "workshops" ? (
              <div className="pt-14">
                <WorkshopsSection workshops={INITIAL_WORKSHOPS} />
              </div>
            ) : null}

            {activeSection === "services" ? (
              <div className="pt-14">
                <ServicesSection
                  services={services}
                  language={language}
                  currency={currency}
                  onToggleArchive={handleToggleArchiveService}
                  onAddService={handleAddService}
                />
              </div>
            ) : null}

            {activeSection === "schedule" ? (
              <div className="pt-14">
                <ScheduleSection
                  requests={requests}
                  workshops={INITIAL_WORKSHOPS}
                  onSelectRequest={setSelectedRequest}
                />
              </div>
            ) : null}

            {activeSection === "reports" ? (
              <div className="pt-14">
                <ReportsSection language={language} currency={currency} />
              </div>
            ) : null}

            {activeSection === "staff" ? (
              <div className="pt-14">
                <StaffSection
                  staff={staff}
                  language={language}
                  onToggleStaffActive={handleToggleStaffActive}
                  onInviteStaff={handleInviteStaff}
                />
              </div>
            ) : null}

            {activeSection === "settings" ? (
              <div className="pt-14">
                <SettingsSection
                  key={`${adminProfile.displayName}:${adminProfile.email}`}
                  language={language}
                  currency={currency}
                  profile={adminProfile}
                  onSaveProfile={handleSaveProfile}
                  onLanguageChange={handleLanguageChange}
                  onCurrencyChange={handleCurrencyChange}
                  onRequestLogout={() => setLogoutModalOpen(true)}
                />
              </div>
            ) : null}
          </div>
        </main>
      </div>

      {/* Request Quick-Detail Modal (centered + backdrop blur 3px) */}
      <AdminModal
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        eyebrow="Service Request Detail"
        title={selectedRequest ? `${selectedRequest.id} · ${selectedRequest.service}` : ""}
        titleId="request-detail-title"
      >
        {selectedRequest ? (
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <RequestStatusPill status={selectedRequest.status} />
              <PriorityPill priority={selectedRequest.priority} />
            </div>

            <dl className="mt-4 divide-y divide-[#F4EFEA] text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-[#7C6873]">Customer</dt>
                <dd className="font-semibold text-[#3B2633]">{selectedRequest.customer}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#7C6873]">Vehicle</dt>
                <dd className="font-semibold text-[#3B2633]">{selectedRequest.vehicle}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#7C6873]">Workshop</dt>
                <dd className="font-semibold text-[#3B2633]">{selectedRequest.workshop}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#7C6873]">Scheduled</dt>
                <dd className="font-semibold text-[#3B2633] tabular-nums">
                  {selectedRequest.date} · {selectedRequest.time}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#7C6873]">Estimate</dt>
                <dd className="font-semibold text-[#3B2633] tabular-nums">
                  {formatAdminCurrency(selectedRequest.estimateUsd, currency)}
                </dd>
              </div>
            </dl>

            <p className="mt-3 rounded-xl bg-[#FAF6F8] p-3 text-xs text-[#5B4753]">
              {selectedRequest.notes}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#5B4753]">
                Update status:
                <select
                  value={selectedRequest.status}
                  onChange={(e) =>
                    handleStatusChange(selectedRequest.id, e.target.value as RequestStatus)
                  }
                  className="rounded-xl border border-[#E6DCE2] bg-white px-3 py-1.5 text-xs font-normal text-[#3B2633]"
                >
                  {ALL_REQUEST_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="rounded-xl bg-[#5B3E4F] px-4 py-2 text-xs font-bold text-white hover:bg-[#4A3140]"
              >
                Done
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>
      {/* Logout Confirmation Modal (centered + backdrop blur 3px) */}
      <AdminModal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        eyebrow={isId ? "Sesi Admin" : "Admin Session"}
        title={isId ? "Keluar dari konsol admin?" : "Log out of admin console?"}
        titleId="logout-confirm-title"
      >
        <p className="text-xs leading-relaxed text-[#6E5C65]">
          {isId
            ? `Anda sedang masuk sebagai ${adminProfile.displayName} (${adminProfile.email}). Keluar akan mengakhiri sesi dan mengarahkan Anda ke Portal Login Admin.`
            : `You are signed in as ${adminProfile.displayName} (${adminProfile.email}). Logging out will end this session and return you to the Admin Login Portal.`}
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setLogoutModalOpen(false)}
            className="rounded-xl bg-[#F4EEF2] px-4 py-2 text-xs font-semibold text-[#4B3A45] transition hover:bg-[#E9DEE5]"
          >
            {isId ? "Batal" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={handleConfirmLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D94F5C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#C03E4B]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {isId ? "Ya, keluar" : "Yes, log out"}
          </button>
        </div>
      </AdminModal>
    </div>
  );
}

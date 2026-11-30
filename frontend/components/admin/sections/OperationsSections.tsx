"use client";

import { useState } from "react";
import { Check, Copy, Info, LogOut, UserPlus } from "lucide-react";
import {
  ADMIN_COPY,
  ALL_REQUEST_STATUSES,
  REPORT_DATA_BY_PERIOD,
  ROLE_PERMISSIONS,
  formatAdminCurrency,
  type AdminCurrency,
  type AdminLanguage,
  type AdminServiceRequest,
  type AdminStaffMember,
  type AdminWorkshop,
  type ReportPeriod,
} from "@/lib/data/admin-mock";
import {
  ActiveStatePill,
  RequestStatusPill,
  StatusProgressBar,
} from "@/components/admin/AdminBadges";
import { AdminModal } from "@/components/admin/AdminModal";

export function ScheduleSection({
  requests,
  workshops,
  onSelectRequest,
}: {
  requests: AdminServiceRequest[];
  workshops: AdminWorkshop[];
  onSelectRequest: (req: AdminServiceRequest) => void;
}) {
  const [selectedDate, setSelectedDate] = useState("2026-11-29");
  const appointments = requests.filter((r) => r.date === selectedDate);
  const assignments = appointments.filter((a) => Boolean(a.mechanic));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#3B2633]">Appointment agenda</h2>
        <p className="text-xs text-[#7C6873]">
          Choose a day to inspect bookings and workshop capacity.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)] lg:col-span-7">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753]">
              Schedule date
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-[#E6DCE2] px-3 py-2 text-xs font-medium text-[#3B2633] focus:border-[#7B5267] focus:outline-none"
              />
            </label>
            <span className="text-xs font-bold text-[#3B2633]">
              {appointments.length} appointment{appointments.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="space-y-4">
            {appointments.map((apt) => (
              <div key={apt.id} className="border-l-2 border-[#E8BF5B] pl-4">
                <p className="text-xs font-bold text-[#3B2633]">
                  {apt.time} · {apt.id} · {apt.service}
                </p>
                <p className="mt-0.5 text-xs text-[#7C6873]">
                  {apt.customer} · {apt.workshop}
                  {apt.mechanic ? ` · ${apt.mechanic}` : ""}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <RequestStatusPill status={apt.status} />
                  <button
                    type="button"
                    onClick={() => onSelectRequest(apt)}
                    className="text-xs font-semibold text-[#7B5267] hover:underline"
                  >
                    Reschedule
                  </button>
                </div>
              </div>
            ))}
            {appointments.length === 0 ? (
              <p className="py-6 text-xs text-[#8E7A85]">
                No appointments scheduled for {selectedDate}. Try 2026-11-29 or 2026-11-30.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div
            style={{ animationDelay: "80ms" }}
            className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)]"
          >
            <h3 className="mb-4 text-base font-bold text-[#3B2633]">Workshop capacity</h3>
            <div className="space-y-4">
              {workshops.map((w) => {
                const pct = Math.round((w.workloadCurrent / w.workloadMax) * 100);
                return (
                  <div key={w.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#4B3A45]">{w.name}</span>
                      <span className="font-bold text-[#3B2633] tabular-nums">
                        {w.workloadCurrent} / {w.workloadMax}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEAE6]">
                      <div
                        className="h-full rounded-full bg-[#5B8C6E] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-bold text-[#3B2633]">Mechanic assignments</h3>
            <div
              style={{ animationDelay: "140ms" }}
              className="admin-card-enter divide-y divide-[#F4EFEA] rounded-2xl border border-[#F0E9E4] bg-white px-5 py-2 shadow-[0_6px_20px_rgba(91,62,79,0.05)]"
            >
              {assignments.length > 0 ? (
                assignments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-xs font-bold text-[#3B2633]">{a.mechanic}</p>
                      <p className="text-[11px] text-[#7C6873]">{a.workshop}</p>
                    </div>
                    <span className="text-xs text-[#6E5C65] tabular-nums">
                      {a.time} · {a.id}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-[#8E7A85]">No mechanics assigned on this date.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportsSection({
  language,
  currency,
}: {
  language: AdminLanguage;
  currency: AdminCurrency;
}) {
  const t = ADMIN_COPY[language].reports;
  const [period, setPeriod] = useState<ReportPeriod>("30 days");
  const [copied, setCopied] = useState(false);

  const periodData = REPORT_DATA_BY_PERIOD[period];
  const maxVol = Math.max(...periodData.volume.map((v) => v.value), 1);
  const maxRev = Math.max(...periodData.revenueByService.map((r) => r.amountUsd), 1);
  const totalRevUsd = periodData.revenueByService.reduce((sum, r) => sum + r.amountUsd, 0);

  function handleCopySummary() {
    const summary = `ServisRoda Operational Summary (${t.periods[period]}): ${periodData.requestsCreated} ${t.requestsWord}, ${formatAdminCurrency(totalRevUsd, currency)} ${t.completedWord}.`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(summary);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#3B2633]">{t.heading}</h2>
          <p className="text-xs text-[#7C6873]">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E6DCE2] bg-white px-4 py-2 text-xs font-bold text-[#3B2633] shadow-sm transition hover:bg-[#FAF6F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#2F6B48]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? t.copied : t.copySummary}
        </button>
      </div>

      {/* Period tabs — dynamically updates ALL 4 report cards */}
      <div className="flex gap-2">
        {(["7 days", "30 days", "90 days"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267] ${
              period === p
                ? "bg-[#5B3E4F] text-white shadow-sm"
                : "border border-[#E6DCE2] bg-white text-[#5B4753] hover:bg-[#FAF6F8]"
            }`}
          >
            {t.periods[p]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Service volume bar chart */}
        <div className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(91,62,79,0.1)]">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#3B2633]">{t.serviceVolume}</h3>
            <span className="text-xs font-semibold text-[#7B5267]">{t.periods[period]}</span>
          </div>
          <p className="mb-6 text-xs text-[#8E7A85]">
            {periodData.requestsCreated} {t.requestsCreated}
          </p>
          <div className="flex h-44 items-end justify-around gap-4 border-b border-[#F2ECE8] pb-2 pt-4">
            {periodData.volume.map((item) => {
              const heightPct = Math.max(4, Math.round((item.value / maxVol) * 100));
              return (
                <div
                  key={item.label}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-xs font-bold text-[#3B2633] tabular-nums">{item.value}</span>
                  <div
                    className="w-8 rounded-t-md bg-[#F2C75C] transition-all duration-300"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-around text-[11px] text-[#8E7A85]">
            {periodData.volume.map((item) => (
              <span key={item.label}>{item.label}</span>
            ))}
          </div>
        </div>

        {/* 2. Status distribution (updates per period) */}
        <div
          style={{ animationDelay: "60ms" }}
          className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(91,62,79,0.1)]"
        >
          <h3 className="mb-4 text-base font-bold text-[#3B2633]">{t.statusDistribution}</h3>
          <div className="space-y-3">
            {ALL_REQUEST_STATUSES.map((status) => (
              <StatusProgressBar
                key={status}
                status={status}
                count={periodData.statusCounts[status]}
                total={periodData.requestsCreated}
              />
            ))}
          </div>
        </div>

        {/* 3. Revenue by service (updates per period + currency) */}
        <div
          style={{ animationDelay: "120ms" }}
          className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(91,62,79,0.1)]"
        >
          <h3 className="mb-4 text-base font-bold text-[#3B2633]">{t.revenueByService}</h3>
          <div className="space-y-3.5">
            {periodData.revenueByService.map((row) => {
              const pct = Math.round((row.amountUsd / maxRev) * 100);
              return (
                <div key={row.service} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4B3A45]">{row.service}</span>
                    <span className="font-bold text-[#3B2633] tabular-nums">
                      {formatAdminCurrency(row.amountUsd, currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEAE6]">
                    <div
                      className="h-full rounded-full bg-[#5B8C6E] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-5 text-[11px] text-[#8E7A85]">
            {t.completedTotal} {formatAdminCurrency(totalRevUsd, currency)}
          </p>
        </div>

        {/* 4. Workshop performance & Customer growth (updates per period) */}
        <div
          style={{ animationDelay: "180ms" }}
          className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(91,62,79,0.1)]"
        >
          <h3 className="mb-4 text-base font-bold text-[#3B2633]">{t.workshopPerformance}</h3>
          <div className="divide-y divide-[#F4EFEA]">
            {periodData.workshopPerformance.map((w) => (
              <div key={w.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-xs font-bold text-[#3B2633]">{w.name}</p>
                  <p className="text-[11px] text-[#8E7A85]">
                    ★ {w.rating.toFixed(1)} · {w.requests} {t.requestsWord}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#3B2633] tabular-nums">
                  {w.completed} {t.completedWord}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-[#F4EFEA] pt-4">
            <h4 className="text-sm font-bold text-[#3B2633]">{t.customerGrowth}</h4>
            <p className="mt-1 text-xs text-[#7C6873]">
              {periodData.newCustomers} {t.newCustomersText} · {periodData.totalCustomers} total
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaffSection({
  staff,
  language,
  onToggleStaffActive,
  onInviteStaff,
}: {
  staff: AdminStaffMember[];
  language: AdminLanguage;
  onToggleStaffActive: (id: string) => void;
  onInviteStaff: (member: { name: string; email: string; role: AdminStaffMember["role"] }) => void;
}) {
  const t = ADMIN_COPY[language].staff;
  const [showInvite, setShowInvite] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminStaffMember["role"]>("Operations Admin");

  const activeCount = staff.filter((m) => m.active).length;

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onInviteStaff({ name: name.trim(), email: email.trim(), role });
    setName("");
    setEmail("");
    setShowInvite(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#3B2633]">{t.heading}</h2>
          <p className="text-xs text-[#7C6873]">
            {activeCount} {t.activeMembers}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowInvite(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4CE6A] px-4 py-2.5 text-xs font-bold text-[#3B2633] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EFC250] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {t.inviteStaff}
        </button>
      </div>

      {/* Centered Blur Popup Modal for Invite Staff */}
      <AdminModal
        open={showInvite}
        onClose={() => setShowInvite(false)}
        eyebrow={t.modalEyebrow}
        title={t.modalTitle}
        titleId="invite-staff-modal-title"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.fullName}
            <input
              type="text"
              required
              placeholder="e.g. Budi Santoso"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCE2] px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.email}
            <input
              type="email"
              required
              placeholder="email@servisroda.example"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCE2] px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.role}
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminStaffMember["role"])}
              className="w-full rounded-xl border border-[#E6DCE2] bg-white px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            >
              <option value="Super Admin">Super Admin</option>
              <option value="Operations Admin">Operations Admin</option>
              <option value="Workshop Manager">Workshop Manager</option>
              <option value="Support Agent">Support Agent</option>
            </select>
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="rounded-xl bg-[#F4EEF2] px-4 py-2 text-xs font-semibold text-[#4B3A45] transition hover:bg-[#E9DEE5]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#5B3E4F] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#4A3140]"
            >
              {t.sendInvite}
            </button>
          </div>
        </form>
      </AdminModal>

      <div className="admin-card-enter overflow-x-auto rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.05)]">
        <table className="w-full min-w-[640px] text-left">
          <thead>
            <tr className="border-b border-[#EFE8E4] text-[10px] font-bold uppercase tracking-wider text-[#8E7A85]">
              <th className="py-3 pr-4">Name</th>
              <th className="py-3 pr-4">Email</th>
              <th className="py-3 pr-4">Role</th>
              <th className="py-3 pr-4">Last Activity</th>
              <th className="py-3 pr-4">State</th>
              <th className="py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EFEA] text-xs">
            {staff.map((m) => (
              <tr key={m.id}>
                <td className="py-3.5 pr-4 font-bold text-[#3B2633]">{m.name}</td>
                <td className="py-3.5 pr-4 text-[#6E5C65]">{m.email}</td>
                <td className="py-3.5 pr-4 text-[#4B3A45]">{m.role}</td>
                <td className="py-3.5 pr-4 text-[#6E5C65]">{m.lastActivity}</td>
                <td className="py-3.5 pr-4">
                  <ActiveStatePill active={m.active} />
                </td>
                <td className="py-3.5">
                  <button
                    type="button"
                    onClick={() => onToggleStaffActive(m.id)}
                    className="font-bold text-[#8E3B46] hover:underline"
                  >
                    {m.active ? t.deactivate : t.activate}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-bold text-[#3B2633]">{t.rolePermissions}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_PERMISSIONS.map((rp, idx) => (
            <div
              key={rp.role}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(91,62,79,0.1)]"
            >
              <h4 className="text-sm font-bold text-[#3B2633]">{rp.role}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#7C6873]">{rp.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsSection({
  language,
  currency,
  profile,
  onSaveProfile,
  onLanguageChange,
  onCurrencyChange,
  onRequestLogout,
}: {
  language: AdminLanguage;
  currency: AdminCurrency;
  profile: { displayName: string; email: string };
  onSaveProfile: (next: { displayName: string; email: string }) => void;
  onLanguageChange: (lang: AdminLanguage) => void;
  onCurrencyChange: (curr: AdminCurrency) => void;
  onRequestLogout: () => void;
}) {
  const t = ADMIN_COPY[language].settings;
  const isId = language === "id";
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [email, setEmail] = useState(profile.email);
  const [saved, setSaved] = useState(false);
  const [notifNew, setNotifNew] = useState(true);
  const [notifOverdue, setNotifOverdue] = useState(true);
  const [notifConflicts, setNotifConflicts] = useState(true);
  const [timezone, setTimezone] = useState("Local time");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = displayName.trim() || profile.displayName;
    const cleanEmail = email.trim() || profile.email;
    onSaveProfile({ displayName: cleanName, email: cleanEmail });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#3B2633]">{t.heading}</h2>
        <p className="text-xs text-[#7C6873]">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSave}
          className="admin-card-enter space-y-4 rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)]"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#3B2633]">{t.profile}</h3>
            <span className="rounded-full bg-[#F4EEF2] px-2.5 py-0.5 text-[10px] font-semibold text-[#5B3E4F]">
              Super Admin
            </span>
          </div>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.displayName}
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCE2] px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.emailAddress}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCE2] px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          <p className="text-[11px] text-[#8E7A85]">
            {isId
              ? "Tersimpan di browser (localStorage) dan langsung memperbarui avatar, sidebar, serta data Super Admin di menu Staf."
              : "Saved in browser storage and immediately updates your header avatar, sidebar identity, and Super Admin entry in Staff."}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="rounded-xl bg-[#F4CE6A] px-5 py-2.5 text-xs font-bold text-[#3B2633] shadow-sm transition hover:bg-[#EFC250]"
              >
                {t.saveProfile}
              </button>
              {saved ? (
                <span className="text-xs font-semibold text-[#2F6B48]">{t.saved}</span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onRequestLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0D2D0] bg-[#FDF5F5] px-4 py-2 text-xs font-bold text-[#9A3D37] transition hover:bg-[#FBEAE8]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? "Keluar sesi" : "Log out"}
            </button>
          </div>
        </form>

        <div
          style={{ animationDelay: "60ms" }}
          className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)]"
        >
          <h3 className="mb-4 text-base font-bold text-[#3B2633]">{t.notifications}</h3>
          <div className="divide-y divide-[#F4EFEA] text-xs">
            <label className="flex cursor-pointer items-center justify-between py-3">
              <span className="text-[#4B3A45]">{t.newRequests}</span>
              <input
                type="checkbox"
                checked={notifNew}
                onChange={(e) => setNotifNew(e.target.checked)}
                className="h-4 w-4 accent-[#5B8C6E]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between py-3">
              <span className="text-[#4B3A45]">{t.overdueServices}</span>
              <input
                type="checkbox"
                checked={notifOverdue}
                onChange={(e) => setNotifOverdue(e.target.checked)}
                className="h-4 w-4 accent-[#5B8C6E]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between py-3">
              <span className="text-[#4B3A45]">{t.scheduleConflicts}</span>
              <input
                type="checkbox"
                checked={notifConflicts}
                onChange={(e) => setNotifConflicts(e.target.checked)}
                className="h-4 w-4 accent-[#5B8C6E]"
              />
            </label>
          </div>
          <p className="mt-3 text-[11px] text-[#8E7A85]">{t.notifHint}</p>
        </div>

        <div
          style={{ animationDelay: "120ms" }}
          className="admin-card-enter space-y-4 rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_20px_rgba(91,62,79,0.05)]"
        >
          <h3 className="text-base font-bold text-[#3B2633]">{t.systemSettings}</h3>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.displayLanguage}
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as AdminLanguage)}
              className="w-full rounded-xl border border-[#E6DCE2] bg-white px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.displayTimezone}
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCE2] bg-white px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            >
              <option value="Local time">Local time</option>
              <option value="Asia/Jakarta (WIB)">Asia/Jakarta (WIB)</option>
              <option value="UTC">UTC</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-xs font-semibold text-[#5B4753]">
            {t.displayCurrency}
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as AdminCurrency)}
              className="w-full rounded-xl border border-[#E6DCE2] bg-white px-3.5 py-2.5 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            >
              <option value="USD">USD ($)</option>
              <option value="IDR">IDR (Rp)</option>
            </select>
          </label>
          <p className="text-[11px] text-[#8E7A85]">{t.systemHint}</p>
        </div>

        <div
          style={{ animationDelay: "180ms" }}
          className="admin-card-enter flex items-start gap-3 rounded-2xl border border-[#F4E3B2] bg-[#FCF3CF] p-6"
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#5A876B]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-[#3B2633]">{t.prototypeTitle}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6E5C65]">{t.prototypeDesc}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

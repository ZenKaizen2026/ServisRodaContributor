"use client";

import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import {
  ADMIN_COPY,
  ALL_REQUEST_STATUSES,
  formatAdminCurrency,
  type AdminActivityItem,
  type AdminCurrency,
  type AdminLanguage,
  type AdminSectionId,
  type AdminServiceRequest,
} from "@/lib/data/admin-mock";
import { RequestStatusPill, StatusProgressBar } from "@/components/admin/AdminBadges";

interface DashboardSectionProps {
  requests: AdminServiceRequest[];
  customersCount: number;
  workshopsCount: number;
  activities: AdminActivityItem[];
  language: AdminLanguage;
  currency: AdminCurrency;
  onNavigate: (section: AdminSectionId) => void;
  onSelectRequest: (request: AdminServiceRequest) => void;
}

export function DashboardSection({
  requests,
  customersCount,
  workshopsCount,
  activities,
  language,
  currency,
  onNavigate,
  onSelectRequest,
}: DashboardSectionProps) {
  const t = ADMIN_COPY[language].dashboard;

  const pendingReviewCount = requests.filter(
    (r) => r.status === "New" || r.status === "Pending Review",
  ).length;
  const activeServicesCount = requests.filter(
    (r) =>
      r.status === "Confirmed" ||
      r.status === "In Progress" ||
      r.status === "Waiting for Parts",
  ).length;
  const completedRequests = requests.filter((r) => r.status === "Completed");
  const totalRevenueUsd = completedRequests.reduce((sum, r) => sum + r.estimateUsd, 0);

  const kpis = [
    {
      id: "total",
      label: t.totalRequests,
      value: String(requests.length),
      sub: t.totalRequestsSub,
      icon: ClipboardList,
      wide: false,
    },
    {
      id: "pending",
      label: t.pendingReview,
      value: String(pendingReviewCount),
      sub: t.pendingReviewSub,
      icon: Clock,
      wide: false,
    },
    {
      id: "active",
      label: t.activeServices,
      value: String(activeServicesCount),
      sub: t.activeServicesSub,
      icon: Wrench,
      wide: false,
    },
    {
      id: "completed",
      label: t.completed,
      value: String(completedRequests.length),
      sub: t.completedSub,
      icon: CheckCircle2,
      wide: false,
    },
    {
      id: "revenue",
      label: t.revenue,
      value: formatAdminCurrency(totalRevenueUsd, currency),
      sub: t.revenueSub,
      icon: Wallet,
      wide: true,
    },
    {
      id: "network",
      label: t.customersWorkshops,
      value: `${customersCount} / ${workshopsCount}`,
      sub: t.customersWorkshopsSub,
      icon: Users,
      wide: false,
    },
  ];

  const recentRequests = requests.slice(0, 5);

  return (
    <div className="space-y-8">
      {/* 6 KPI Cards overlapping hero — Revenue gets 2 columns on xl so full IDR never truncates */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          const isLongValue = kpi.value.length > 9;
          return (
            <div
              key={kpi.id}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`admin-card-enter group rounded-2xl border border-[#F0E9E4] bg-white p-4 shadow-[0_6px_20px_rgba(91,62,79,0.06)] transition-all duration-200 hover:-translate-y-1 hover:border-[#DECED7] hover:shadow-[0_14px_30px_rgba(91,62,79,0.12)] ${
                kpi.wide ? "xl:col-span-2" : ""
              }`}
            >
              <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FBECEF] text-[#8E4B62] transition-transform duration-200 group-hover:scale-110">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="text-xs font-medium text-[#7C6873]">{kpi.label}</p>
              <p
                title={kpi.value}
                className={`mt-1 font-bold tracking-tight text-[#3B2633] tabular-nums whitespace-nowrap ${
                  isLongValue ? "text-lg sm:text-xl" : "text-xl xl:text-2xl"
                }`}
              >
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#5A876B]">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Recent requests + Quick actions */}
        <div className="space-y-6 lg:col-span-8">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#3B2633]">{t.recentRequests}</h2>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="rounded-md px-1 text-xs font-semibold text-[#7B5267] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
              >
                {t.viewAll}
              </button>
            </div>

            <div
              style={{ animationDelay: "180ms" }}
              className="admin-card-enter divide-y divide-[#F3ECE8] rounded-2xl border border-[#F0E9E4] bg-white px-5 py-2 shadow-[0_6px_20px_rgba(91,62,79,0.04)] transition-all duration-200 hover:border-[#DECED7] hover:shadow-[0_12px_28px_rgba(91,62,79,0.09)]"
            >
              {recentRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 transition-colors duration-150 hover:bg-[#FCF9FA] -mx-2 rounded-xl px-2"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectRequest(req)}
                      className="rounded text-left text-sm font-bold text-[#3B2633] underline decoration-[#C5B3BE] underline-offset-2 transition hover:text-[#7B5267] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
                    >
                      {req.id} · {req.service}
                    </button>
                    <p className="mt-0.5 text-xs text-[#7C6873]">
                      {req.customer} · {req.workshop} ·{" "}
                      <span className="font-semibold text-[#5B4753]">
                        {formatAdminCurrency(req.estimateUsd, currency)}
                      </span>
                    </p>
                  </div>
                  <RequestStatusPill status={req.status} />
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#3B2633]">{t.quickActions}</h2>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="rounded-xl bg-[#F4CE6A] px-4 py-2.5 text-xs font-bold text-[#3B2633] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EFC250] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
              >
                {t.reviewRequests}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("schedule")}
                className="rounded-xl bg-[#F2EBF0] px-4 py-2.5 text-xs font-semibold text-[#4B3A45] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E7DCE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
              >
                {t.openSchedule}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("services")}
                className="rounded-xl bg-[#F2EBF0] px-4 py-2.5 text-xs font-semibold text-[#4B3A45] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E7DCE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
              >
                {t.addService}
              </button>
            </div>
          </section>
        </div>

        {/* Right: Status breakdown + Notifications + Recent activity */}
        <div className="space-y-6 lg:col-span-4">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#3B2633]">{t.statusBreakdown}</h2>
            <div
              style={{ animationDelay: "240ms" }}
              className="admin-card-enter space-y-3 rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DECED7] hover:shadow-[0_12px_28px_rgba(91,62,79,0.09)]"
            >
              {ALL_REQUEST_STATUSES.map((status) => (
                <StatusProgressBar
                  key={status}
                  status={status}
                  count={requests.filter((r) => r.status === status).length}
                  total={requests.length}
                />
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#3B2633]">{t.notifications}</h2>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="rounded-md px-1 text-xs font-semibold text-[#7B5267] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
              >
                {t.viewAll}
              </button>
            </div>
            <div
              style={{ animationDelay: "300ms" }}
              className="admin-card-enter flex items-start gap-3 rounded-2xl border border-[#F4E3B2] bg-[#FCF3CF] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#5A876B]" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-[#3B2633]">
                  {pendingReviewCount} {t.alertsToReview}
                </p>
                <p className="mt-0.5 text-xs text-[#6E5C65]">{t.alertDetail}</p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#3B2633]">{t.recentActivity}</h2>
            <div
              style={{ animationDelay: "360ms" }}
              className="admin-card-enter divide-y divide-[#F3ECE8] rounded-2xl border border-[#F0E9E4] bg-white px-4 py-2 shadow-[0_6px_20px_rgba(91,62,79,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DECED7] hover:shadow-[0_12px_28px_rgba(91,62,79,0.09)]"
            >
              {activities.map((item) => (
                <div key={item.id} className="py-3">
                  <p className="text-xs font-semibold text-[#3B2633]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#8E7A85]">{item.timestamp}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

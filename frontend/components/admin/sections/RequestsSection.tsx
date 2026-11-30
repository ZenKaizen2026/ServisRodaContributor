"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  ADMIN_COPY,
  ALL_REQUEST_STATUSES,
  type AdminLanguage,
  type AdminServiceItem,
  type AdminServiceRequest,
  type RequestPriority,
  type RequestStatus,
} from "@/lib/data/admin-mock";
import { PriorityPill, RequestStatusPill } from "@/components/admin/AdminBadges";

interface RequestsSectionProps {
  requests: AdminServiceRequest[];
  catalogServices: AdminServiceItem[];
  language: AdminLanguage;
  onSelectRequest: (request: AdminServiceRequest) => void;
}

export function RequestsSection({
  requests,
  catalogServices,
  language,
  onSelectRequest,
}: RequestsSectionProps) {
  const t = ADMIN_COPY[language].requests;

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [workshopFilter, setWorkshopFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  // Single source of truth: merge active Service Catalogue names with existing request services
  const uniqueServices = useMemo(() => {
    const names = new Set<string>();
    catalogServices.forEach((s) => {
      if (s.active) names.add(s.name);
    });
    requests.forEach((r) => names.add(r.service));
    return Array.from(names);
  }, [catalogServices, requests]);
  const uniqueWorkshops = useMemo(
    () => Array.from(new Set(requests.map((r) => r.workshop))),
    [requests],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      if (
        q &&
        !`${r.id} ${r.customer} ${r.vehicle} ${r.service} ${r.workshop}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (statusFilter !== "all" && r.status !== (statusFilter as RequestStatus)) {
        return false;
      }
      if (serviceFilter !== "all" && r.service !== serviceFilter) {
        return false;
      }
      if (workshopFilter !== "all" && r.workshop !== workshopFilter) {
        return false;
      }
      if (dateFilter && r.date !== dateFilter) {
        return false;
      }
      if (priorityFilter !== "all" && r.priority !== (priorityFilter as RequestPriority)) {
        return false;
      }
      return true;
    });
  }, [requests, query, statusFilter, serviceFilter, workshopFilter, dateFilter, priorityFilter]);

  return (
    <div className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-6 shadow-[0_6px_24px_rgba(91,62,79,0.06)]">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-[#3B2633]">{t.heading}</h2>
        <p className="mt-1 text-xs text-[#7C6873]">
          {filtered.length} {t.matching}
        </p>
      </div>

      {/* Filters bar — aligned uniformly across mobile, tablet, and desktop */}
      <div className="mb-6 grid grid-cols-1 items-end gap-3 md:grid-cols-2 lg:grid-cols-6">
        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753] lg:col-span-2">
          {t.searchLabel}
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[#9B8792]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="h-[36px] w-full rounded-xl border border-[#E6DCE2] bg-white pl-9 pr-3 text-xs font-normal text-[#3B2633] placeholder:text-[#9B8792] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </div>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753]">
          {t.status}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-[36px] rounded-xl border border-[#E6DCE2] bg-white px-3 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
          >
            <option value="all">{t.allStatuses}</option>
            {ALL_REQUEST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753]">
          {t.service}
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="h-[36px] rounded-xl border border-[#E6DCE2] bg-white px-3 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
          >
            <option value="all">{t.allServices}</option>
            {uniqueServices.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753]">
          {t.workshop}
          <select
            value={workshopFilter}
            onChange={(e) => setWorkshopFilter(e.target.value)}
            className="h-[36px] rounded-xl border border-[#E6DCE2] bg-white px-3 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
          >
            <option value="all">{t.allWorkshops}</option>
            {uniqueWorkshops.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753]">
            {t.date}
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-[36px] rounded-xl border border-[#E6DCE2] bg-white px-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#5B4753]">
            {t.priority}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-[36px] rounded-xl border border-[#E6DCE2] bg-white px-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            >
              <option value="all">{t.allPriorities}</option>
              <option value="High">High</option>
              <option value="Normal">Normal</option>
              <option value="Low">Low</option>
            </select>
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-b border-[#EFE8E4] text-[10px] font-bold uppercase tracking-wider text-[#8E7A85]">
              <th className="py-3 pr-4">Request</th>
              <th className="py-3 pr-4">Customer</th>
              <th className="py-3 pr-4">Vehicle</th>
              <th className="py-3 pr-4">Service</th>
              <th className="py-3 pr-4">Workshop</th>
              <th className="py-3 pr-4">Date</th>
              <th className="py-3 pr-4">Priority</th>
              <th className="py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EFEA] text-xs">
            {filtered.map((req) => (
              <tr
                key={req.id}
                onClick={() => onSelectRequest(req)}
                className="cursor-pointer transition hover:bg-[#FAF6F8]"
              >
                <td className="py-3.5 pr-4 font-bold text-[#3B2633] underline decoration-[#C5B3BE] underline-offset-2">
                  {req.id}
                </td>
                <td className="py-3.5 pr-4 text-[#4B3A45]">{req.customer}</td>
                <td className="py-3.5 pr-4 text-[#4B3A45]">{req.vehicle}</td>
                <td className="py-3.5 pr-4 text-[#4B3A45]">{req.service}</td>
                <td className="py-3.5 pr-4 text-[#4B3A45]">{req.workshop}</td>
                <td className="py-3.5 pr-4 text-[#6E5C65] tabular-nums">
                  <div>{req.date}</div>
                  <div className="text-[11px] text-[#9B8792]">{req.time}</div>
                </td>
                <td className="py-3.5 pr-4">
                  <PriorityPill priority={req.priority} />
                </td>
                <td className="py-3.5">
                  <RequestStatusPill status={req.status} />
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-xs text-[#8E7A85]">
                  {t.empty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-[11px] text-[#8E7A85]">
        Showing {filtered.length} of {requests.length} {t.showing}
      </p>
    </div>
  );
}

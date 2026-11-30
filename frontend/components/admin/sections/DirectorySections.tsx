"use client";

import { useState } from "react";
import { Car, Disc, Plus, Settings2, User, Wrench, Zap } from "lucide-react";
import {
  currencyInputToUsd,
  formatAdminCurrency,
  type AdminCurrency,
  type AdminCustomer,
  type AdminLanguage,
  type AdminServiceItem,
  type AdminVehicle,
  type AdminWorkshop,
} from "@/lib/data/admin-mock";
import { ActiveStatePill } from "@/components/admin/AdminBadges";
import { AdminModal } from "@/components/admin/AdminModal";

export function CustomersSection({
  customers,
  currency,
}: {
  customers: AdminCustomer[];
  currency: AdminCurrency;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#3B2633]">Customers</h2>
        <p className="text-xs text-[#7C6873]">{customers.length} customer profiles</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {customers.map((c, idx) => (
          <div
            key={c.id}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#DECED7] hover:shadow-[0_14px_30px_rgba(91,62,79,0.12)]"
          >
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBECEF] text-[#5B3E4F]">
              <User className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-[#3B2633]">{c.name}</h3>
            <p className="mt-0.5 truncate text-xs text-[#8E7A85]">{c.email}</p>

            <dl className="mt-4 divide-y divide-[#F4EFEA] text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#7C6873]">Vehicles</dt>
                <dd className="font-bold text-[#3B2633] tabular-nums">{c.vehicles}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#7C6873]">Requests</dt>
                <dd className="font-bold text-[#3B2633] tabular-nums">{c.requests}</dd>
              </div>
              <div className="flex items-center justify-between pt-2">
                <dt className="text-[#7C6873]">Lifetime value</dt>
                <dd className="font-bold text-[#3B2633] tabular-nums">
                  {formatAdminCurrency(c.lifetimeValue, currency)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

export function VehiclesSection({ vehicles }: { vehicles: AdminVehicle[] }) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#3B2633]">Vehicles</h2>
        <p className="text-xs text-[#7C6873]">{vehicles.length} connected vehicle records</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {vehicles.map((v, idx) => (
          <div
            key={v.id}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#DECED7] hover:shadow-[0_14px_30px_rgba(91,62,79,0.12)]"
          >
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBECEF] text-[#3B6EA5]">
              <Car className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-[#3B2633]">{v.model}</h3>
            <p className="mt-0.5 text-xs text-[#8E7A85]">
              {v.owner} · {v.plate}
            </p>

            <dl className="mt-4 divide-y divide-[#F4EFEA] text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#7C6873]">Mileage</dt>
                <dd className="font-bold text-[#3B2633] tabular-nums">{v.mileage}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#7C6873]">Fuel</dt>
                <dd className="font-bold text-[#3B2633]">{v.fuel}</dd>
              </div>
              <div className="flex items-center justify-between pt-2">
                <dt className="text-[#7C6873]">Service records</dt>
                <dd className="font-bold text-[#3B2633] tabular-nums">{v.serviceRecords}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkshopsSection({ workshops }: { workshops: AdminWorkshop[] }) {
  const activeCount = workshops.filter((w) => w.active).length;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#3B2633]">Workshop network</h2>
        <p className="text-xs text-[#7C6873]">
          {activeCount} active of {workshops.length} workshops
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {workshops.map((w, idx) => (
          <div
            key={w.id}
            style={{ animationDelay: `${idx * 55}ms` }}
            className="admin-card-enter rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#DECED7] hover:shadow-[0_14px_30px_rgba(91,62,79,0.12)]"
          >
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBECEF] text-[#9B7A8C]">
              <Wrench className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-[#3B2633]">{w.name}</h3>
            <p className="mt-0.5 text-xs text-[#8E7A85]">
              {w.district} · ★ {w.rating.toFixed(1)}
            </p>

            <dl className="mt-4 divide-y divide-[#F4EFEA] text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-[#7C6873]">Today&apos;s workload</dt>
                <dd className="font-bold text-[#3B2633] tabular-nums">
                  {w.workloadCurrent} / {w.workloadMax}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-[#7C6873]">Hours</dt>
                <dd className="text-right font-semibold text-[#3B2633]">{w.hours}</dd>
              </div>
            </dl>

            <div className="mt-4">
              <ActiveStatePill active={w.active} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ServicesSectionProps {
  services: AdminServiceItem[];
  language: AdminLanguage;
  currency: AdminCurrency;
  onToggleArchive: (id: string) => void;
  onAddService: (service: Omit<AdminServiceItem, "id" | "active" | "icon">) => void;
}

export function ServicesSection({
  services,
  language,
  currency,
  onToggleArchive,
  onAddService,
}: ServicesSectionProps) {
  const isId = language === "id";
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<AdminServiceItem["category"]>("Maintenance");
  const [priceInput, setPriceInput] = useState(currency === "IDR" ? "150000" : "45");
  const [durationMin, setDurationMin] = useState("60");
  const [formError, setFormError] = useState<string | null>(null);

  const activeCount = services.filter((s) => s.active).length;

  function openAddModal() {
    setFormError(null);
    setPriceInput(currency === "IDR" ? "150000" : "45");
    setShowAdd(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const duplicate = services.some(
      (s) => s.name.trim().toLowerCase() === trimmedName.toLowerCase(),
    );
    if (duplicate) {
      setFormError(
        isId
          ? `Layanan "${trimmedName}" sudah ada di katalog. Gunakan nama lain agar filter tetap rapi.`
          : `Service "${trimmedName}" already exists in the catalogue. Use a unique name.`,
      );
      return;
    }

    const numericInput = Math.max(0, Number(priceInput) || 0);
    onAddService({
      name: trimmedName,
      description:
        description.trim() ||
        (isId ? "Layanan standar bengkel ServisRoda." : "Standard workshop service offering."),
      category,
      startingAt: currencyInputToUsd(numericInput, currency),
      durationMin: Math.max(15, Number(durationMin) || 30),
    });
    setName("");
    setDescription("");
    setFormError(null);
    setShowAdd(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#3B2633]">
            {isId ? "Katalog layanan" : "Service catalogue"}
          </h2>
          <p className="text-xs text-[#7C6873]">
            {activeCount} {isId ? "layanan aktif" : "active offerings"}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4CE6A] px-4 py-2.5 text-xs font-bold text-[#3B2633] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EFC250] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {isId ? "Tambah layanan" : "Add service"}
        </button>
      </div>

      <AdminModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        eyebrow={isId ? "Katalog Layanan" : "Service Catalogue"}
        title={isId ? "Tambah layanan baru" : "Add new service"}
        titleId="add-service-modal-title"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block space-y-1 text-xs font-semibold text-[#5B4753]">
            {isId ? "Nama layanan" : "Service name"}
            <input
              type="text"
              required
              placeholder={isId ? "cth. Servis CVT Lengkap" : "e.g. CVT Tune-Up"}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError(null);
              }}
              className="w-full rounded-xl border border-[#E6DCE2] px-3.5 py-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          {formError ? (
            <p className="rounded-lg bg-[#FBEAE8] px-3 py-2 text-xs font-medium text-[#9A3D37]">
              {formError}
            </p>
          ) : null}
          <label className="block space-y-1 text-xs font-semibold text-[#5B4753]">
            {isId ? "Deskripsi" : "Description"}
            <textarea
              rows={2}
              placeholder={
                isId ? "Deskripsi singkat layanan ini" : "Short description of this service"
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCE2] px-3.5 py-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs font-semibold text-[#5B4753]">
              {isId ? "Kategori" : "Category"}
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AdminServiceItem["category"])}
                className="w-full rounded-xl border border-[#E6DCE2] bg-white px-2.5 py-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
              >
                <option value="Maintenance">Maintenance</option>
                <option value="Tires">Tires</option>
                <option value="Inspection">Inspection</option>
                <option value="Electrical">Electrical</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#5B4753]">
              {isId ? `Harga dasar (${currency})` : `Base price (${currency})`}
              <input
                type="number"
                min={0}
                step={currency === "IDR" ? 5000 : 1}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="w-full rounded-xl border border-[#E6DCE2] px-3 py-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#5B4753]">
              {isId ? "Durasi (menit)" : "Duration (min)"}
              <input
                type="number"
                min={15}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full rounded-xl border border-[#E6DCE2] px-3 py-2 text-xs font-normal text-[#3B2633] focus:border-[#7B5267] focus:outline-none focus:ring-2 focus:ring-[#7B5267]/20"
              />
            </label>
          </div>
          <p className="text-[11px] text-[#8E7A85]">
            {isId
              ? "Layanan baru yang aktif otomatis muncul di filter Service Requests."
              : "Active services automatically appear in the Service Requests filter."}
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl bg-[#F4EEF2] px-4 py-2 text-xs font-semibold text-[#4B3A45] hover:bg-[#E9DEE5]"
            >
              {isId ? "Batal" : "Cancel"}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#5B3E4F] px-4 py-2 text-xs font-bold text-white hover:bg-[#4A3140]"
            >
              {isId ? "Simpan layanan" : "Save service"}
            </button>
          </div>
        </form>
      </AdminModal>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {services.map((s, idx) => {
          const Icon = s.icon === "tire" ? Disc : s.icon === "bolt" ? Zap : Settings2;
          const iconColor =
            s.icon === "bolt"
              ? "text-[#D97736]"
              : s.icon === "tire"
                ? "text-[#7B5267]"
                : "text-[#8E7B9E]";
          return (
            <div
              key={s.id}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="admin-card-enter flex flex-col justify-between rounded-2xl border border-[#F0E9E4] bg-white p-5 shadow-[0_6px_20px_rgba(91,62,79,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#DECED7] hover:shadow-[0_14px_30px_rgba(91,62,79,0.12)]"
            >
              <div>
                <div
                  className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBECEF] ${iconColor}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-[#3B2633]">{s.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#7C6873]">{s.description}</p>

                <dl className="mt-4 divide-y divide-[#F4EFEA] text-xs">
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#7C6873]">Category</dt>
                    <dd className="font-bold text-[#3B2633]">{s.category}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#7C6873]">Starting at</dt>
                    <dd className="font-bold text-[#3B2633] tabular-nums">
                      {formatAdminCurrency(s.startingAt, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[#7C6873]">Duration</dt>
                    <dd className="font-bold text-[#3B2633] tabular-nums">{s.durationMin} min</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <ActiveStatePill active={s.active} />
                <button
                  type="button"
                  onClick={() => onToggleArchive(s.id)}
                  className="rounded-lg bg-[#F4EEF2] px-3 py-1.5 text-xs font-semibold text-[#4B3A45] transition hover:bg-[#E9DEE5]"
                >
                  {s.active ? "Archive" : "Restore"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

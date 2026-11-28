import type { TicketStatus } from "@/types/database";

const STATUS_LABELS: Readonly<Record<TicketStatus, string>> = {
  ANTRE: "Antre",
  DIKERJAKAN: "Dikerjakan",
  MENUNGGU_SPAREPART: "Menunggu Sparepart",
  MENUNGGU_APPROVAL_BIAYA: "Menunggu Approval Biaya",
  SELESAI: "Selesai",
  DIAMBIL: "Diambil",
  DIBATALKAN: "Dibatalkan",
};

const STATUS_HEX_COLORS: Readonly<Record<TicketStatus, string>> = {
  ANTRE: "#FBBF24",
  DIKERJAKAN: "#3B82F6",
  MENUNGGU_SPAREPART: "#F59E0B",
  MENUNGGU_APPROVAL_BIAYA: "#EF4444",
  SELESAI: "#22C55E",
  DIAMBIL: "#6B7280",
  DIBATALKAN: "#9CA3AF",
};

const STATUS_ICONS: Readonly<Record<TicketStatus, string>> = {
  ANTRE: "⏳",
  DIKERJAKAN: "🔧",
  MENUNGGU_SPAREPART: "⏸️",
  MENUNGGU_APPROVAL_BIAYA: "❓",
  SELESAI: "✅",
  DIAMBIL: "📦",
  DIBATALKAN: "❌",
};

/**
 * Class badge per status mempertahankan warna Modul 4 bagian 2.2 dengan teks berkontras >= 4.5:1 (WCAG AA).
 * Khusus badge amber dan warna terang memakai teks gelap (#111827 / text-gray-950).
 */
const STATUS_BADGE_CLASSES: Readonly<Record<TicketStatus, string>> = {
  ANTRE: "bg-[#FBBF24] text-gray-950 border-[#D97706]",
  DIKERJAKAN: "bg-[#3B82F6] text-gray-950 border-[#1D4ED8]",
  MENUNGGU_SPAREPART: "bg-[#F59E0B] text-gray-950 border-[#B45309]",
  MENUNGGU_APPROVAL_BIAYA: "bg-[#EF4444] text-gray-950 border-[#B91C1C]",
  SELESAI: "bg-[#22C55E] text-gray-950 border-[#15803D]",
  DIAMBIL: "bg-[#6B7280] text-white border-[#4B5563]",
  DIBATALKAN: "bg-[#9CA3AF] text-gray-950 border-[#6B7280]",
};

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const dateTimeWibFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const timeWibFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount);
}

export function formatLicensePlate(plate: string): string {
  return plate.toUpperCase().replace(/\s+/g, " ").trim();
}

export function maskLicensePlate(plate: string): string {
  const formatted = formatLicensePlate(plate);
  const parts = formatted.split(" ");
  if (parts.length >= 3) {
    return `${parts[0]} **** ${parts[parts.length - 1]}`;
  }
  if (formatted.length <= 3) {
    return formatted;
  }
  return `${formatted.slice(0, 2)}****${formatted.slice(-2)}`;
}

export function formatDateTimeWib(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return `${dateTimeWibFormatter.format(date)} WIB`;
}

export function formatTimeWib(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return `${timeWibFormatter.format(date)} WIB`;
}

export function getStatusLabel(status: TicketStatus): string {
  return STATUS_LABELS[status];
}

export function getStatusColor(status: TicketStatus): string {
  return STATUS_HEX_COLORS[status];
}

export function getStatusIcon(status: TicketStatus): string {
  return STATUS_ICONS[status];
}

export function getStatusBadgeClasses(status: TicketStatus): string {
  return STATUS_BADGE_CLASSES[status];
}

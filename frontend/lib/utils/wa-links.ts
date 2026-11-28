import type { TicketStatus } from "@/types/database";
import { formatRupiah, getStatusLabel } from "./formatters";

export function normalizeWaNumber(phoneNumber: string): string {
  const digits = phoneNumber.replace(/\D/g, "");
  if (!digits) {
    return "";
  }
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  return `62${digits}`;
}

export function generateWaLink(phoneNumber: string, message: string): string {
  const normalized = normalizeWaNumber(phoneNumber);
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encodedMessage}`;
}

export function buildTicketNotificationMessage(params: {
  ticketCode: string;
  queueNumber: number;
  status: TicketStatus;
  workshopName: string;
  trackingUrl: string;
}): string {
  return [
    "*ServisRoda — Informasi Status Servis*",
    "",
    `Bengkel: ${params.workshopName}`,
    `Kode Tiket: ${params.ticketCode}`,
    `Nomor Antrian: #${params.queueNumber}`,
    `Status Saat Ini: ${getStatusLabel(params.status)}`,
    "",
    "Pantau progres servis motor Anda melalui tautan berikut:",
    params.trackingUrl,
  ].join("\n");
}

export function buildCostApprovalWaMessage(params: {
  ticketCode: string;
  amount: number;
  description: string;
  approvalUrl: string;
}): string {
  return [
    "*ServisRoda — Persetujuan Biaya Tambahan*",
    "",
    `Kode Tiket: ${params.ticketCode}`,
    `Rincian: ${params.description}`,
    `Estimasi Biaya Tambahan: ${formatRupiah(params.amount)}`,
    "",
    "Mohon pilih Setuju atau Tolak melalui tautan berikut:",
    params.approvalUrl,
    "",
    "Pekerjaan tambahan tidak akan dilanjutkan sebelum Anda memberikan keputusan.",
  ].join("\n");
}

export function buildCustomerToWorkshopMessage(params: {
  ticketCode: string;
  queueNumber: number;
}): string {
  return `Halo Bengkel, saya ingin menanyakan progres servis motor saya (Tiket ${params.ticketCode}, Antrian #${params.queueNumber}).`;
}

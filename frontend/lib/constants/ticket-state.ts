import type { ApprovalStatus, TicketStatus } from "@/types/database";

/**
 * Keputusan terbuka A: perilaku ketika pelanggan MENOLAK biaya tambahan.
 * - "RETURN_TO_DIKERJAKAN": default sesuai MODUL 2 & MODUL 3 (tiket langsung kembali ke DIKERJAKAN).
 * - "STAY_AND_WAIT_MECHANIC": draf MODUL 5 (tiket tetap di MENUNGGU_APPROVAL_BIAYA sampai mekanik klik lanjutkan).
 */
export type RejectionBehavior = "RETURN_TO_DIKERJAKAN" | "STAY_AND_WAIT_MECHANIC";

export const REJECTION_BEHAVIOR: RejectionBehavior = "RETURN_TO_DIKERJAKAN";

/**
 * Peta transisi status mekanik yang sah sesuai state machine MODUL 2 bagian 5 / MODUL 3.
 * Catatan: Transisi MENUNGGU_APPROVAL_BIAYA -> DIKERJAKAN normalnya dipicu oleh keputusan pelanggan.
 * Transisi ANTRE -> DIBATALKAN masih [PLANNED / SEMIFINAL-FINAL], sehingga tidak dibuka di board v1.
 */
export const MECHANIC_TRANSITION_MAP: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  ANTRE: ["DIKERJAKAN"],
  DIKERJAKAN: ["MENUNGGU_SPAREPART", "SELESAI"],
  MENUNGGU_SPAREPART: ["DIKERJAKAN"],
  MENUNGGU_APPROVAL_BIAYA: [],
  SELESAI: ["DIAMBIL"],
  DIAMBIL: [],
  DIBATALKAN: [],
};

/**
 * Status tiket tujuan setelah pelanggan memutuskan biaya tambahan.
 */
export function getTicketStatusAfterApprovalDecision(
  decision: "approved" | "rejected",
  behavior: RejectionBehavior = REJECTION_BEHAVIOR
): TicketStatus {
  if (decision === "approved") {
    return "DIKERJAKAN";
  }
  return behavior === "RETURN_TO_DIKERJAKAN" ? "DIKERJAKAN" : "MENUNGGU_APPROVAL_BIAYA";
}

/**
 * Mengembalikan daftar status berikutnya yang dapat dipicu mekanik pada kartu board.
 * Jika REJECTION_BEHAVIOR = "STAY_AND_WAIT_MECHANIC" dan approval terbaru bernilai "rejected",
 * mekanik mendapat tombol "Lanjutkan tanpa biaya tambahan" menuju DIKERJAKAN.
 */
export function getAllowedMechanicNextStatuses(
  currentStatus: TicketStatus,
  latestApprovalStatus: ApprovalStatus | null,
  behavior: RejectionBehavior = REJECTION_BEHAVIOR
): TicketStatus[] {
  if (
    currentStatus === "MENUNGGU_APPROVAL_BIAYA" &&
    behavior === "STAY_AND_WAIT_MECHANIC" &&
    latestApprovalStatus === "rejected"
  ) {
    return ["DIKERJAKAN"];
  }
  return [...MECHANIC_TRANSITION_MAP[currentStatus]];
}

export const BOARD_LANES: ReadonlyArray<{ status: TicketStatus; label: string }> = [
  { status: "ANTRE", label: "Antre" },
  { status: "DIKERJAKAN", label: "Dikerjakan" },
  { status: "MENUNGGU_SPAREPART", label: "Menunggu Sparepart" },
  { status: "MENUNGGU_APPROVAL_BIAYA", label: "Menunggu Approval Biaya" },
  { status: "SELESAI", label: "Selesai" },
  { status: "DIAMBIL", label: "Diambil" },
];

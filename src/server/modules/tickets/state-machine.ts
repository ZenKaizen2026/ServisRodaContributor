import { AppError, type TicketStatus } from '@/contracts';

export const TICKET_LOCKED_STATUSES: readonly TicketStatus[] = [
  'SELESAI',
  'DIAMBIL',
  'DIBATALKAN',
] as const;

export const TERMINAL_TICKET_STATUSES: readonly TicketStatus[] = [
  'DIAMBIL',
  'DIBATALKAN',
] as const;

export interface AllowedNextStatusesOptions {
  hasPendingApproval?: boolean;
  allowPlannedCancel?: boolean;
}

const BASE_TRANSITIONS: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  ANTRE: ['DIKERJAKAN'],
  DIKERJAKAN: ['MENUNGGU_SPAREPART', 'MENUNGGU_APPROVAL_BIAYA', 'SELESAI'],
  MENUNGGU_SPAREPART: ['DIKERJAKAN'],
  MENUNGGU_APPROVAL_BIAYA: ['DIKERJAKAN'],
  SELESAI: ['DIAMBIL'],
  DIAMBIL: [],
  DIBATALKAN: [],
};

export function getAllowedNextStatuses(
  currentStatus: TicketStatus,
  optionsOrPending: boolean | AllowedNextStatusesOptions = false
): TicketStatus[] {
  const hasPendingApproval =
    typeof optionsOrPending === 'boolean'
      ? optionsOrPending
      : (optionsOrPending.hasPendingApproval ?? false);
  const allowPlannedCancel =
    typeof optionsOrPending === 'boolean'
      ? false
      : (optionsOrPending.allowPlannedCancel ?? false);

  if (currentStatus === 'MENUNGGU_APPROVAL_BIAYA' && hasPendingApproval) {
    return [];
  }

  if (currentStatus === 'ANTRE' && allowPlannedCancel) {
    return ['DIKERJAKAN', 'DIBATALKAN'];
  }

  return [...BASE_TRANSITIONS[currentStatus]];
}

export interface AssertManualTransitionInput {
  currentStatus: TicketStatus;
  nextStatus: TicketStatus;
  expectedCurrentStatus?: TicketStatus;
  hasPendingApproval: boolean;
  allowPlannedCancel?: boolean;
}

export function assertManualTransition(input: AssertManualTransitionInput): void {
  if (
    input.expectedCurrentStatus !== undefined &&
    input.expectedCurrentStatus !== input.currentStatus
  ) {
    throw new AppError(
      'STALE_TICKET_STATE',
      `Status tiket sudah berubah menjadi ${input.currentStatus}. Silakan segarkan daftar antrean.`
    );
  }

  if (
    input.currentStatus === 'MENUNGGU_APPROVAL_BIAYA' &&
    input.hasPendingApproval &&
    input.nextStatus !== 'MENUNGGU_APPROVAL_BIAYA'
  ) {
    throw new AppError(
      'PENDING_APPROVAL_UNRESOLVED',
      'Tiket tidak dapat dipindahkan secara manual karena persetujuan biaya pelanggan masih berstatus pending.'
    );
  }

  const allowed = getAllowedNextStatuses(input.currentStatus, {
    hasPendingApproval: input.hasPendingApproval,
    allowPlannedCancel: input.allowPlannedCancel,
  });

  if (!allowed.includes(input.nextStatus)) {
    throw new AppError(
      'INVALID_STATUS_TRANSITION',
      `Transisi status dari ${input.currentStatus} ke ${input.nextStatus} tidak diizinkan.`
    );
  }
}

export interface ComputeStatusTimestampsInput {
  nextStatus: TicketStatus;
  existingReadyAt: string | null;
  existingPickedUpAt: string | null;
  nowIso?: string;
}

export function computeStatusTimestamps(input: ComputeStatusTimestampsInput): {
  ready_at: string | null;
  picked_up_at: string | null;
} {
  const nowIso = input.nowIso ?? new Date().toISOString();
  return {
    ready_at:
      input.nextStatus === 'SELESAI'
        ? (input.existingReadyAt ?? nowIso)
        : input.existingReadyAt,
    picked_up_at:
      input.nextStatus === 'DIAMBIL'
        ? (input.existingPickedUpAt ?? nowIso)
        : input.existingPickedUpAt,
  };
}

export function isTicketLockedForItems(status: TicketStatus): boolean {
  return TICKET_LOCKED_STATUSES.includes(status);
}

export function assertTicketItemsUnlocked(status: TicketStatus): void {
  if (isTicketLockedForItems(status)) {
    throw new AppError(
      'TICKET_LOCKED',
      `Item servis tidak dapat ditambahkan karena tiket sudah berstatus ${status}.`
    );
  }
}

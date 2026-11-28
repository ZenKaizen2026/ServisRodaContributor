import { describe, expect, it } from 'vitest';
import { AppError } from '@/contracts';
import {
  assertManualTransition,
  assertTicketItemsUnlocked,
  computeStatusTimestamps,
  getAllowedNextStatuses,
  isTicketLockedForItems,
} from '@/server/modules/tickets/state-machine';

describe('tickets/state-machine', () => {
  describe('getAllowedNextStatuses', () => {
    it('returns only DIKERJAKAN for ANTRE in MVP v1', () => {
      expect(getAllowedNextStatuses('ANTRE')).toEqual(['DIKERJAKAN']);
      expect(getAllowedNextStatuses('ANTRE', { hasPendingApproval: false })).toEqual([
        'DIKERJAKAN',
      ]);
    });

    it('includes DIBATALKAN for ANTRE only when allowPlannedCancel is enabled', () => {
      expect(
        getAllowedNextStatuses('ANTRE', {
          hasPendingApproval: false,
          allowPlannedCancel: true,
        })
      ).toEqual(['DIKERJAKAN', 'DIBATALKAN']);
    });

    it('returns MENUNGGU_SPAREPART, MENUNGGU_APPROVAL_BIAYA, SELESAI for DIKERJAKAN', () => {
      expect(getAllowedNextStatuses('DIKERJAKAN')).toEqual([
        'MENUNGGU_SPAREPART',
        'MENUNGGU_APPROVAL_BIAYA',
        'SELESAI',
      ]);
    });

    it('returns DIKERJAKAN for MENUNGGU_SPAREPART', () => {
      expect(getAllowedNextStatuses('MENUNGGU_SPAREPART')).toEqual(['DIKERJAKAN']);
    });

    it('returns [] for MENUNGGU_APPROVAL_BIAYA when approval is pending (both boolean & options forms)', () => {
      expect(getAllowedNextStatuses('MENUNGGU_APPROVAL_BIAYA', true)).toEqual([]);
      expect(
        getAllowedNextStatuses('MENUNGGU_APPROVAL_BIAYA', { hasPendingApproval: true })
      ).toEqual([]);
    });

    it('returns [DIKERJAKAN] for MENUNGGU_APPROVAL_BIAYA when no approval is pending', () => {
      expect(getAllowedNextStatuses('MENUNGGU_APPROVAL_BIAYA', false)).toEqual([
        'DIKERJAKAN',
      ]);
      expect(
        getAllowedNextStatuses('MENUNGGU_APPROVAL_BIAYA', { hasPendingApproval: false })
      ).toEqual(['DIKERJAKAN']);
    });

    it('returns DIAMBIL for SELESAI and [] for terminal states DIAMBIL & DIBATALKAN', () => {
      expect(getAllowedNextStatuses('SELESAI')).toEqual(['DIAMBIL']);
      expect(getAllowedNextStatuses('DIAMBIL')).toEqual([]);
      expect(getAllowedNextStatuses('DIBATALKAN')).toEqual([]);
    });
  });

  describe('assertManualTransition', () => {
    it('allows valid forward transitions', () => {
      expect(() =>
        assertManualTransition({
          currentStatus: 'ANTRE',
          nextStatus: 'DIKERJAKAN',
          expectedCurrentStatus: 'ANTRE',
          hasPendingApproval: false,
        })
      ).not.toThrow();

      expect(() =>
        assertManualTransition({
          currentStatus: 'DIKERJAKAN',
          nextStatus: 'SELESAI',
          hasPendingApproval: false,
        })
      ).not.toThrow();

      expect(() =>
        assertManualTransition({
          currentStatus: 'SELESAI',
          nextStatus: 'DIAMBIL',
          hasPendingApproval: false,
        })
      ).not.toThrow();
    });

    it('throws STALE_TICKET_STATE (409) when expectedCurrentStatus mismatches currentStatus', () => {
      expect(() =>
        assertManualTransition({
          currentStatus: 'SELESAI',
          nextStatus: 'DIAMBIL',
          expectedCurrentStatus: 'DIKERJAKAN',
          hasPendingApproval: false,
        })
      ).toThrowError(AppError);

      try {
        assertManualTransition({
          currentStatus: 'SELESAI',
          nextStatus: 'DIAMBIL',
          expectedCurrentStatus: 'DIKERJAKAN',
          hasPendingApproval: false,
        });
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('STALE_TICKET_STATE');
        expect((err as AppError).httpStatus).toBe(409);
      }
    });

    it('blocks manual exit from MENUNGGU_APPROVAL_BIAYA when approval is pending with PENDING_APPROVAL_UNRESOLVED (409)', () => {
      try {
        assertManualTransition({
          currentStatus: 'MENUNGGU_APPROVAL_BIAYA',
          nextStatus: 'DIKERJAKAN',
          expectedCurrentStatus: 'MENUNGGU_APPROVAL_BIAYA',
          hasPendingApproval: true,
        });
        expect.fail('Expected PENDING_APPROVAL_UNRESOLVED');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('PENDING_APPROVAL_UNRESOLVED');
        expect((err as AppError).httpStatus).toBe(409);
      }
    });

    it('blocks ANTRE -> DIBATALKAN in MVP v1 with INVALID_STATUS_TRANSITION (409)', () => {
      try {
        assertManualTransition({
          currentStatus: 'ANTRE',
          nextStatus: 'DIBATALKAN',
          hasPendingApproval: false,
        });
        expect.fail('Expected INVALID_STATUS_TRANSITION');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('INVALID_STATUS_TRANSITION');
        expect((err as AppError).httpStatus).toBe(409);
      }
    });

    it('blocks illegal jumps like ANTRE -> SELESAI or DIAMBIL -> DIKERJAKAN', () => {
      for (const [from, to] of [
        ['ANTRE', 'SELESAI'],
        ['ANTRE', 'DIAMBIL'],
        ['MENUNGGU_SPAREPART', 'SELESAI'],
        ['SELESAI', 'DIKERJAKAN'],
        ['DIAMBIL', 'DIKERJAKAN'],
        ['DIBATALKAN', 'ANTRE'],
      ] as const) {
        try {
          assertManualTransition({
            currentStatus: from,
            nextStatus: to,
            hasPendingApproval: false,
          });
          expect.fail(`Expected INVALID_STATUS_TRANSITION for ${from} -> ${to}`);
        } catch (err) {
          expect(err).toBeInstanceOf(AppError);
          expect((err as AppError).code).toBe('INVALID_STATUS_TRANSITION');
          expect((err as AppError).httpStatus).toBe(409);
        }
      }
    });

    it('rejects all 7 self-transitions (S -> S) with INVALID_STATUS_TRANSITION (409)', () => {
      const allStatuses = [
        'ANTRE',
        'DIKERJAKAN',
        'MENUNGGU_SPAREPART',
        'MENUNGGU_APPROVAL_BIAYA',
        'SELESAI',
        'DIAMBIL',
        'DIBATALKAN',
      ] as const;

      for (const status of allStatuses) {
        for (const hasPendingApproval of [false, true]) {
          expect(() =>
            assertManualTransition({
              currentStatus: status,
              nextStatus: status,
              expectedCurrentStatus: status,
              hasPendingApproval,
            })
          ).toThrowError(
            expect.objectContaining({
              code: 'INVALID_STATUS_TRANSITION',
              httpStatus: 409,
            })
          );
        }
      }
    });

    it('enforces PENDING_APPROVAL_UNRESOLVED precedence for all non-self exits from MENUNGGU_APPROVAL_BIAYA while pending', () => {
      for (const nextStatus of [
        'ANTRE',
        'DIKERJAKAN',
        'MENUNGGU_SPAREPART',
        'SELESAI',
        'DIAMBIL',
        'DIBATALKAN',
      ] as const) {
        expect(() =>
          assertManualTransition({
            currentStatus: 'MENUNGGU_APPROVAL_BIAYA',
            nextStatus,
            expectedCurrentStatus: 'MENUNGGU_APPROVAL_BIAYA',
            hasPendingApproval: true,
          })
        ).toThrowError(
          expect.objectContaining({
            code: 'PENDING_APPROVAL_UNRESOLVED',
            httpStatus: 409,
          })
        );
      }
    });
  });

  describe('computeStatusTimestamps', () => {
    it('sets ready_at automatically when entering SELESAI and preserves existing timestamps', () => {
      const result = computeStatusTimestamps({
        nextStatus: 'SELESAI',
        existingReadyAt: null,
        existingPickedUpAt: null,
        nowIso: '2026-11-27T11:00:00.000Z',
      });
      expect(result).toEqual({
        ready_at: '2026-11-27T11:00:00.000Z',
        picked_up_at: null,
      });
    });

    it('sets picked_up_at automatically when entering DIAMBIL while preserving ready_at', () => {
      const result = computeStatusTimestamps({
        nextStatus: 'DIAMBIL',
        existingReadyAt: '2026-11-27T11:00:00.000Z',
        existingPickedUpAt: null,
        nowIso: '2026-11-27T12:00:00.000Z',
      });
      expect(result).toEqual({
        ready_at: '2026-11-27T11:00:00.000Z',
        picked_up_at: '2026-11-27T12:00:00.000Z',
      });
    });
  });

  describe('item lock guard', () => {
    it('locks items for SELESAI, DIAMBIL, and DIBATALKAN', () => {
      expect(isTicketLockedForItems('ANTRE')).toBe(false);
      expect(isTicketLockedForItems('DIKERJAKAN')).toBe(false);
      expect(isTicketLockedForItems('MENUNGGU_SPAREPART')).toBe(false);
      expect(isTicketLockedForItems('MENUNGGU_APPROVAL_BIAYA')).toBe(false);
      expect(isTicketLockedForItems('SELESAI')).toBe(true);
      expect(isTicketLockedForItems('DIAMBIL')).toBe(true);
      expect(isTicketLockedForItems('DIBATALKAN')).toBe(true);

      expect(() => assertTicketItemsUnlocked('DIKERJAKAN')).not.toThrow();
      try {
        assertTicketItemsUnlocked('SELESAI');
        expect.fail('Expected TICKET_LOCKED');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('TICKET_LOCKED');
        expect((err as AppError).httpStatus).toBe(409);
      }
    });
  });
});

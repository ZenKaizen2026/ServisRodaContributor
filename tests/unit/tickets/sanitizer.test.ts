import { describe, expect, it } from 'vitest';
import { PublicTicketDtoSchema, type PublicTicketSourceRecord } from '@/contracts';
import {
  maskLicensePlate,
  normalizeLicensePlate,
  toPublicTicketDto,
} from '@/server/modules/tickets/sanitizer';

describe('tickets/sanitizer', () => {
  describe('normalizeLicensePlate', () => {
    it('trims, uppercases, and collapses multiple spaces', () => {
      expect(normalizeLicensePlate('  be   1234   ab  ')).toBe('BE 1234 AB');
      expect(normalizeLicensePlate('b 1 xyz')).toBe('B 1 XYZ');
      expect(normalizeLicensePlate('d1234abc')).toBe('D1234ABC');
    });
  });

  describe('maskLicensePlate', () => {
    it('masks standard Indonesian plates into BE **** AB format', () => {
      expect(maskLicensePlate('BE 1234 AB')).toBe('BE **** AB');
      expect(maskLicensePlate('  b   9876   xyz ')).toBe('B **** XYZ');
      expect(maskLicensePlate('D 1 A')).toBe('D **** A');
    });

    it('masks compact plates without spaces', () => {
      expect(maskLicensePlate('BE1234AB')).toBe('BE **** AB');
      expect(maskLicensePlate('B1234')).toBe('B ****');
      expect(maskLicensePlate('B1A')).toBe('B **** A');
      expect(maskLicensePlate('BE1234')).toBe('BE ****');
    });

    it('masks separator, merged digit+suffix, and digit-first plates without leaking digits', () => {
      expect(maskLicensePlate('B-1234-XYZ')).toBe('B **** XYZ');
      expect(maskLicensePlate('B.1234.AB')).toBe('B **** AB');
      expect(maskLicensePlate('B 1234XYZ')).toBe('B **** XYZ');
      expect(maskLicensePlate('B1234XYZ')).toBe('B **** XYZ');
      expect(maskLicensePlate('1234 AB')).toBe('**** AB');
      expect(maskLicensePlate('1234AB')).toBe('**** AB');
      expect(maskLicensePlate('1234')).toBe('****');
      expect(maskLicensePlate('  b\t1234\n\rxyz  ')).toBe('B **** XYZ');
      expect(maskLicensePlate('   ')).toBe('****');
    });
  });

  describe('toPublicTicketDto', () => {
    it('strips customer_whatsapp and any extra raw PII fields and masks license_plate', () => {
      const sourceWithLeakAttempt = {
        workshop_name: 'Bengkel Motor Mandiri',
        workshop_address: 'Jl. Contoh No. 12, Bandar Lampung',
        ticket_code: 'SR-20261127-0001',
        queue_date: '2026-11-27',
        queue_number: 1,
        license_plate: 'BE 1234 AB',
        customer_whatsapp: '6281234567890',
        workshop_id: '11111111-1111-4111-8111-111111111111',
        customer_name_initial: 'S.R.',
        complaint: 'Ganti oli dan cek rem depan',
        ticket_status: 'DIKERJAKAN',
        ready_at: null,
        picked_up_at: null,
        items: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            service_ticket_id: '33333333-3333-4333-8333-333333333333',
            item_name: 'Oli MPX2',
            quantity: 1,
            price: 55000,
          },
        ],
        active_approval: {
          id: '44444444-4444-4444-8444-444444444444',
          service_ticket_id: '33333333-3333-4333-8333-333333333333',
          additional_cost_amount: 85000,
          description: 'Ganti kampas rem',
          approval_status: 'pending',
          customer_decided_at: null,
          created_at: '2026-11-27T10:30:00.000Z',
        },
        timeline: [
          {
            status: 'ANTRE',
            note: 'Tiket baru masuk antrean',
            created_at: '2026-11-27T10:15:00.000Z',
          },
        ],
      } as unknown as PublicTicketSourceRecord;

      const dto = toPublicTicketDto(sourceWithLeakAttempt);
      const parsed = PublicTicketDtoSchema.parse(dto);
      const serialized = JSON.stringify(parsed);

      expect(parsed.license_plate_masked).toBe('BE **** AB');
      expect(serialized).not.toContain('6281234567890');
      expect(serialized).not.toContain('customer_whatsapp');
      expect(serialized).not.toContain('BE 1234 AB');
      expect(serialized).not.toContain('workshop_id');
      expect(serialized).not.toContain('service_ticket_id');
    });
  });
});

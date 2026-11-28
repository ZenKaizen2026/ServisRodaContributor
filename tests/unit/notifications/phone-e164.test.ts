import { describe, expect, it } from 'vitest';
import { AppError, IndonesianPhoneE164Schema } from '@/contracts';
import { normalizePhoneE164 } from '@/server/modules/notifications';

describe('normalizePhoneE164', () => {
  it('normalizes local 08xx numbers to 628xx E.164 digits', () => {
    const normalized = normalizePhoneE164('081234567890');
    expect(normalized).toBe('6281234567890');
    expect(IndonesianPhoneE164Schema.safeParse(normalized).success).toBe(true);
  });

  it('normalizes +62 8xx numbers with spaces, dashes, and parentheses', () => {
    expect(normalizePhoneE164('+62 812-3456-7890')).toBe('6281234567890');
    expect(normalizePhoneE164('(+62) 813 9876 5432')).toBe('6281398765432');
    expect(normalizePhoneE164(' (0812)-3456-7890 ')).toBe('6281234567890');
  });

  it('accepts already normalized 628xx numbers with optional formatting', () => {
    expect(normalizePhoneE164('6285712345678')).toBe('6285712345678');
    expect(normalizePhoneE164('62 857-1234-5678')).toBe('6285712345678');
  });

  it('accepts minimum (10 local digits) and maximum (14 local digits) Indonesian mobile lengths', () => {
    // 08 + 8 digits = 10 local digits -> 628 + 8 digits (11 chars)
    expect(normalizePhoneE164('0812345678')).toBe('62812345678');
    // 08 + 12 digits = 14 local digits -> 628 + 12 digits (15 chars)
    expect(normalizePhoneE164('08123456789012')).toBe('628123456789012');
  });

  it('rejects landline prefixes, non-Indonesian country codes, and invalid characters', () => {
    const invalidInputs = [
      '',
      '   ',
      '02112345678',
      '+1-555-123-4567',
      '627123456789',
      '081234567', // too short (9 digits)
      '081234567890123', // too long (15 local digits)
      '0812abc45678',
      '62+81234567890',
      '+081234567890',
    ];

    for (const raw of invalidInputs) {
      expect(() => normalizePhoneE164(raw)).toThrow(AppError);
      try {
        normalizePhoneE164(raw);
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('VALIDATION_ERROR');
      }
    }
  });
});

import { AppError, IndonesianPhoneE164Schema } from '@/contracts';

const ALLOWED_RAW_CHARS_RE = /^[\d\s\-().+]+$/;
const LEADING_PLUS_RE = /^[\s(]*\+/;

function invalidPhoneError(): AppError {
  return new AppError(
    'VALIDATION_ERROR',
    'Nomor WhatsApp harus berformat Indonesia yang valid (08xx / +628xx / 628xx)',
    {
      customer_whatsapp: [
        'Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxx, +628xxxxxxxxx, atau 628xxxxxxxxx.',
      ],
    }
  );
}

/**
 * Normalizes Indonesian mobile WhatsApp numbers (`08xx`, `+62 8xx`, `628xx`,
 * including spaces, dashes, dots, and parentheses) into strict `628...` E.164 digits.
 */
export function normalizePhoneE164(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (trimmed.length === 0 || !ALLOWED_RAW_CHARS_RE.test(trimmed)) {
    throw invalidPhoneError();
  }

  const plusCount = (trimmed.match(/\+/g) ?? []).length;
  if (plusCount > 1 || (plusCount === 1 && !LEADING_PLUS_RE.test(trimmed))) {
    throw invalidPhoneError();
  }

  const hasPlusPrefix = plusCount === 1;
  const digitsOnly = trimmed.replace(/\D/g, '');

  let normalized: string;
  if (hasPlusPrefix) {
    // International E.164 with '+' must explicitly start with 628 (reject +08... or +1...)
    if (!digitsOnly.startsWith('628')) {
      throw invalidPhoneError();
    }
    normalized = digitsOnly;
  } else if (digitsOnly.startsWith('08')) {
    normalized = `62${digitsOnly.slice(1)}`;
  } else if (digitsOnly.startsWith('628')) {
    normalized = digitsOnly;
  } else {
    throw invalidPhoneError();
  }

  const parsed = IndonesianPhoneE164Schema.safeParse(normalized);
  if (!parsed.success) {
    throw invalidPhoneError();
  }

  return parsed.data;
}

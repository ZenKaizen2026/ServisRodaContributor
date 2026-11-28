import {
  PublicTicketDtoSchema,
  type PublicTicketDto,
  type PublicTicketSourceRecord,
} from '@/contracts';

export function normalizeLicensePlate(rawPlate: string): string {
  return rawPlate.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function maskLicensePlate(rawPlate: string): string {
  const normalized = normalizeLicensePlate(rawPlate);
  if (normalized.length === 0) {
    return '****';
  }

  const cleaned = normalized
    .replace(/[-._/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length === 0) {
    return '****';
  }

  const tokens = cleaned.split(' ').filter((token) => token.length > 0);

  if (tokens.length >= 3) {
    const first = tokens[0] ?? '';
    const last = tokens[tokens.length - 1] ?? '';

    if (/^\d+$/.test(first)) {
      return /^[A-Z]+$/.test(last) ? `**** ${last}` : '****';
    }

    if (/^\d+$/.test(last)) {
      return `${first} ****`;
    }

    const lastSuffixMatch = /^\d+([A-Z]+)$/.exec(last);
    if (lastSuffixMatch?.[1]) {
      return `${first} **** ${lastSuffixMatch[1]}`;
    }

    return `${first} **** ${last}`;
  }

  if (tokens.length === 2) {
    const first = tokens[0] ?? '';
    const second = tokens[1] ?? '';

    if (/^\d+$/.test(first)) {
      if (/^[A-Z]+$/.test(second)) {
        return `**** ${second}`;
      }
      const secondSuffixMatch = /^\d+([A-Z]+)$/.exec(second);
      return secondSuffixMatch?.[1] ? `**** ${secondSuffixMatch[1]}` : '****';
    }

    const mergedSecondMatch = /^(\d+)([A-Z]+)$/.exec(second);
    if (mergedSecondMatch?.[2]) {
      const prefixLettersMatch = /^([A-Z]+)/.exec(first);
      const prefix = prefixLettersMatch?.[1] ?? first;
      return `${prefix} **** ${mergedSecondMatch[2]}`;
    }

    const compactFirstMatch = /^([A-Z]{1,2})\d+$/.exec(first);
    if (compactFirstMatch?.[1]) {
      return /^[A-Z]+$/.test(second)
        ? `${compactFirstMatch[1]} **** ${second}`
        : `${compactFirstMatch[1]} ****`;
    }

    const prefixLettersMatch = /^([A-Z]+)/.exec(first);
    if (prefixLettersMatch?.[1]) {
      return `${prefixLettersMatch[1]} ****`;
    }

    return '****';
  }

  const single = tokens[0] ?? '';
  const compactMatch = /^([A-Z]{1,2})(\d+)([A-Z]*)$/.exec(single);
  if (compactMatch) {
    const prefix = compactMatch[1] ?? '';
    const suffix = compactMatch[3] ?? '';
    return suffix.length > 0 ? `${prefix} **** ${suffix}` : `${prefix} ****`;
  }

  const digitFirstCompactMatch = /^(\d+)([A-Z]+)$/.exec(single);
  if (digitFirstCompactMatch?.[2]) {
    return `**** ${digitFirstCompactMatch[2]}`;
  }

  if (/^\d+$/.test(single)) {
    return '****';
  }

  const prefix = single.slice(0, Math.min(2, single.length));
  return `${prefix} ****`;
}

export function toPublicTicketDto(
  source: PublicTicketSourceRecord
): PublicTicketDto {
  const sanitized: PublicTicketDto = {
    workshop_name: source.workshop_name,
    workshop_address: source.workshop_address ?? null,
    ticket_code: source.ticket_code,
    queue_date: source.queue_date,
    queue_number: source.queue_number,
    license_plate_masked: maskLicensePlate(source.license_plate),
    customer_name_initial: source.customer_name_initial ?? null,
    complaint: source.complaint,
    ticket_status: source.ticket_status,
    ready_at: source.ready_at ?? null,
    picked_up_at: source.picked_up_at ?? null,
    items: source.items.map((item) => ({
      id: item.id,
      item_name: item.item_name,
      quantity: item.quantity,
      price: item.price,
    })),
    active_approval: source.active_approval
      ? {
          id: source.active_approval.id,
          additional_cost_amount: source.active_approval.additional_cost_amount,
          description: source.active_approval.description,
          approval_status: source.active_approval.approval_status,
          customer_decided_at: source.active_approval.customer_decided_at ?? null,
          created_at: source.active_approval.created_at,
        }
      : null,
    timeline: source.timeline.map((entry) => ({
      status: entry.status,
      note: entry.note ?? null,
      created_at: entry.created_at,
    })),
  };

  return PublicTicketDtoSchema.parse(sanitized);
}

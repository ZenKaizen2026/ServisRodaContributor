import { describe, expect, it } from 'vitest';
import { AppError } from '@/contracts';
import { createWaLinkBuilder } from '@/server/modules/notifications';

describe('createWaLinkBuilder', () => {
  const waLinkBuilder = createWaLinkBuilder();
  const baseInput = {
    customer_whatsapp: '+62 812-3456-7890',
    ticket_code: 'SR-20261127-0005',
    queue_number: 5,
    license_plate: 'BE 1234 AB',
    workshop_name: 'Bengkel Motor Mandiri',
    workshop_address: 'Jl. Soekarno Hatta No. 12, Bandar Lampung',
    tracking_url: 'https://servisroda.vercel.app/track/9f84a2c0e71b4d1289ab0123cd45ef67',
  } as const;

  it('builds a valid wa.me URL for ANTRE condition with ticket details and tracking URL', () => {
    const link = waLinkBuilder.buildWaLink({
      ...baseInput,
      condition: 'ANTRE',
    });

    const parsed = new URL(link);
    expect(parsed.origin).toBe('https://wa.me');
    expect(parsed.pathname).toBe('/6281234567890');
    const text = parsed.searchParams.get('text') ?? '';
    expect(text).toContain('Bengkel Motor Mandiri');
    expect(text).toContain('SR-20261127-0005');
    expect(text).toContain('#5');
    expect(text).toContain('BE 1234 AB');
    expect(text).toContain(baseInput.tracking_url);
  });

  it('builds a valid wa.me URL for MENUNGGU_SPAREPART condition', () => {
    const link = waLinkBuilder.buildWaLink({
      ...baseInput,
      condition: 'MENUNGGU_SPAREPART',
    });

    const parsed = new URL(link);
    expect(parsed.pathname).toBe('/6281234567890');
    const text = parsed.searchParams.get('text') ?? '';
    expect(text.toLowerCase()).toContain('sparepart');
    expect(text).toContain('SR-20261127-0005');
    expect(text).toContain(baseInput.tracking_url);
  });

  it('builds a valid wa.me URL for MENUNGGU_APPROVAL_BIAYA with #approval anchor and cost info', () => {
    const link = waLinkBuilder.buildWaLink({
      ...baseInput,
      condition: 'MENUNGGU_APPROVAL_BIAYA',
      additional_cost_amount: 85000,
      additional_cost_description: 'Kampas rem depan habis total, perlu penggantian',
    });

    const parsed = new URL(link);
    expect(parsed.pathname).toBe('/6281234567890');
    const text = parsed.searchParams.get('text') ?? '';
    expect(text).toContain(`${baseInput.tracking_url}#approval`);
    expect(text).toContain('85.000');
    expect(text).toContain('Kampas rem depan habis total, perlu penggantian');
    // Should not double-append #approval if already provided
    const linkWithAnchor = waLinkBuilder.buildWaLink({
      ...baseInput,
      tracking_url: `${baseInput.tracking_url}#approval`,
      condition: 'MENUNGGU_APPROVAL_BIAYA',
      additional_cost_amount: 85000,
      additional_cost_description: 'Kampas rem depan habis',
    });
    const textWithAnchor = new URL(linkWithAnchor).searchParams.get('text') ?? '';
    expect(textWithAnchor).toContain(`${baseInput.tracking_url}#approval`);
    expect(textWithAnchor).not.toContain('#approval#approval');
  });

  it('builds a valid wa.me URL for SELESAI condition including workshop address', () => {
    const link = waLinkBuilder.buildWaLink({
      ...baseInput,
      condition: 'SELESAI',
    });

    const parsed = new URL(link);
    expect(parsed.pathname).toBe('/6281234567890');
    const text = parsed.searchParams.get('text') ?? '';
    expect(text.toLowerCase()).toContain('selesai');
    expect(text).toContain('Jl. Soekarno Hatta No. 12, Bandar Lampung');
    expect(text).toContain(baseInput.tracking_url);
  });

  it('handles null workshop_address gracefully on SELESAI and supports remaining TicketStatus values', () => {
    const selesaiNoAddr = waLinkBuilder.buildWaLink({
      ...baseInput,
      workshop_address: null,
      condition: 'SELESAI',
    });
    expect(new URL(selesaiNoAddr).pathname).toBe('/6281234567890');

    for (const condition of ['DIKERJAKAN', 'DIAMBIL', 'DIBATALKAN'] as const) {
      const link = waLinkBuilder.buildWaLink({
        ...baseInput,
        condition,
      });
      const parsed = new URL(link);
      expect(parsed.origin).toBe('https://wa.me');
      expect(parsed.pathname).toBe('/6281234567890');
      expect(parsed.searchParams.get('text')).toContain('SR-20261127-0005');
    }
  });

  it('rejects invalid phone numbers inside buildWaLink', () => {
    expect(() =>
      waLinkBuilder.buildWaLink({
        ...baseInput,
        customer_whatsapp: '021555666',
        condition: 'ANTRE',
      })
    ).toThrow(AppError);
  });
});

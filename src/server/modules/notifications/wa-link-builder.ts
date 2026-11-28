import type { BuildWaLinkInput, WaLinkBuilderPort } from '@/contracts';
import { normalizePhoneE164 } from './phone-e164';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function ensureApprovalAnchor(trackingUrl: string): string {
  const trimmed = trackingUrl.trim();
  if (trimmed.endsWith('#approval')) {
    return trimmed;
  }
  const hashIndex = trimmed.indexOf('#');
  const base = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  return `${base}#approval`;
}

function buildWaMessage(input: BuildWaLinkInput): string {
  const header = `Halo, ini informasi servis dari ${input.workshop_name}.`;
  const ticketMeta = `Tiket: ${input.ticket_code} (Antrean #${input.queue_number}) | Plat: ${input.license_plate}`;

  switch (input.condition) {
    case 'ANTRE':
      return [
        header,
        `${ticketMeta}`,
        'Status: ANTRE (motor Anda sudah masuk antrean servis).',
        `Pantau progres secara langsung di: ${input.tracking_url}`,
      ].join('\n');

    case 'MENUNGGU_SPAREPART':
      return [
        header,
        `${ticketMeta}`,
        'Status: MENUNGGU_SPAREPART (servis sedang menunggu ketersediaan sparepart).',
        `Cek pembaruan status di: ${input.tracking_url}`,
      ].join('\n');

    case 'MENUNGGU_APPROVAL_BIAYA': {
      const approvalUrl = ensureApprovalAnchor(input.tracking_url);
      const costDetail =
        input.additional_cost_amount !== undefined
          ? `Estimasi biaya tambahan: ${formatRupiah(input.additional_cost_amount)}`
          : 'Ada pengajuan biaya tambahan untuk kelanjutan servis.';
      const reasonDetail = input.additional_cost_description
        ? `Keterangan: ${input.additional_cost_description}`
        : null;

      return [
        'Ada persetujuan biaya tambahan dari ' + `${input.workshop_name}.`,
        `${ticketMeta}`,
        'Status: MENUNGGU_APPROVAL_BIAYA.',
        costDetail,
        ...(reasonDetail ? [reasonDetail] : []),
        `Silakan setujui atau tolak langsung melalui tautan berikut: ${approvalUrl}`,
      ].join('\n');
    }

    case 'SELESAI': {
      const addressLine = input.workshop_address?.trim()
        ? `Alamat bengkel: ${input.workshop_address.trim()}`
        : `Lokasi pengambilan: ${input.workshop_name}`;

      return [
        header,
        `${ticketMeta}`,
        'Status: SELESAI — motor Anda sudah selesai diservis dan siap diambil.',
        addressLine,
        `Detail nota & riwayat di: ${input.tracking_url}`,
      ].join('\n');
    }

    case 'DIKERJAKAN':
      return [
        header,
        `${ticketMeta}`,
        'Status: DIKERJAKAN (motor Anda sedang dikerjakan mekanik).',
        `Pantau progres di: ${input.tracking_url}`,
      ].join('\n');

    case 'DIAMBIL':
      return [
        header,
        `${ticketMeta}`,
        'Status: DIAMBIL (terima kasih telah menggunakan layanan kami).',
        `Lihat ringkasan servis di: ${input.tracking_url}`,
      ].join('\n');

    case 'DIBATALKAN':
      return [
        header,
        `${ticketMeta}`,
        'Status: DIBATALKAN.',
        `Detail tiket tersedia di: ${input.tracking_url}`,
      ].join('\n');
  }
}

export function buildWaLink(input: BuildWaLinkInput): string {
  const e164Phone = normalizePhoneE164(input.customer_whatsapp);
  const message = buildWaMessage(input);
  return `https://wa.me/${e164Phone}?text=${encodeURIComponent(message)}`;
}

export function createWaLinkBuilder(): WaLinkBuilderPort {
  return {
    normalizePhoneE164,
    buildWaLink,
  };
}

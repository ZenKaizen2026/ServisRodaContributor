// DRAF LOKAL - sepakati dengan backend sebelum push

import { z } from "zod";

export const TicketStatusEnum = z.enum([
  "ANTRE",
  "DIKERJAKAN",
  "MENUNGGU_SPAREPART",
  "MENUNGGU_APPROVAL_BIAYA",
  "SELESAI",
  "DIAMBIL",
  "DIBATALKAN",
]);

export const ApprovalStatusEnum = z.enum(["pending", "approved", "rejected"]);

/**
 * Format plat nomor Indonesia: huruf 1-2 karakter, 1-4 angka, opsional 1-3 huruf akhir.
 * Contoh valid: "B 1234 ABC", "BE 1234 AB", "D5678XY", "B 1234".
 */
export const LICENSE_PLATE_REGEX = /^[A-Z]{1,2}\s?\d{1,4}(\s?[A-Z]{1,3})?$/;

/**
 * Nomor WhatsApp format awalan 62 dan hanya digit (panjang total 10-15 digit).
 */
export const WHATSAPP_62_REGEX = /^62\d{8,13}$/;

export const intakeFormSchema = z.object({
  license_plate: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, " "))
    .refine((v) => v.length >= 3 && v.length <= 12, {
      message: "Plat nomor harus 3–12 karakter",
    })
    .refine((v) => LICENSE_PLATE_REGEX.test(v), {
      message: "Format plat nomor tidak valid (contoh: B 1234 ABC)",
    }),
  customer_whatsapp: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v), {
      message: "Nomor WhatsApp hanya boleh berisi angka",
    })
    .refine((v) => v.startsWith("62"), {
      message: "Nomor WhatsApp harus diawali 62 (contoh: 6281234567890)",
    })
    .refine((v) => WHATSAPP_62_REGEX.test(v), {
      message: "Nomor WhatsApp 62 harus 10–15 digit angka",
    }),
  customer_name_initial: z
    .string()
    .trim()
    .max(50, "Nama / inisial maksimal 50 karakter")
    .optional()
    .or(z.literal("")),
  complaint: z
    .string()
    .trim()
    .min(3, "Keluhan singkat wajib diisi (minimal 3 karakter)")
    .max(200, "Keluhan singkat maksimal 200 karakter"),
});

export type IntakeFormValues = z.infer<typeof intakeFormSchema>;

export const createTicketSchema = z.object({
  workshop_id: z.string().uuid("ID bengkel tidak valid"),
  mechanic_id: z.string().uuid("ID mekanik tidak valid"),
  license_plate: intakeFormSchema.shape.license_plate,
  customer_whatsapp: intakeFormSchema.shape.customer_whatsapp,
  customer_name_initial: z
    .string()
    .trim()
    .max(50, "Nama terlalu panjang")
    .nullable()
    .optional(),
  complaint: intakeFormSchema.shape.complaint,
});

export const updateTicketStatusSchema = z.object({
  ticket_id: z.string().uuid("ID tiket tidak valid"),
  ticket_status: TicketStatusEnum,
  changed_by: z.string().min(1, "Siapa yang mengubah wajib diisi"),
  changed_at_note: z.string().max(300).optional(),
});

export const requestCostApprovalSchema = z.object({
  service_ticket_id: z.string().uuid("ID tiket tidak valid"),
  additional_cost_amount: z
    .number({ invalid_type_error: "Nominal biaya harus berupa angka" })
    .finite("Nominal biaya tidak valid")
    .positive("Estimasi biaya harus lebih dari Rp 0")
    .max(100_000_000, "Estimasi biaya melebihi batas maksimum"),
  description: z
    .string()
    .trim()
    .min(3, "Rincian kerusakan tambahan minimal 3 karakter")
    .max(300, "Rincian maksimal 300 karakter"),
});

export type RequestCostApprovalValues = z.infer<typeof requestCostApprovalSchema>;

export const submitCostApprovalSchema = z.object({
  service_ticket_id: z.string().uuid("ID tiket tidak valid"),
  approval_id: z.string().uuid("ID persetujuan tidak valid"),
  approval_status: z.enum(["approved", "rejected"]),
  customer_decided_at: z.string().datetime().optional(),
});

// Contract Version: 1.0.0 (Fase 1 Baseline — Pending Gate 1 Approval)
// Sole Maintainer: arsitek (docs/.agents/arsitek.md)
// Pure TypeScript + Zod only. Zero PII in PublicTicketDto.

import { z } from 'zod';
import { ApprovalDtoSchema, PublicApprovalDtoSchema } from './approval';
import { IsoDateTimeSchema, IsoDateWibSchema, UuidSchema } from './common';

export const TicketStatusSchema = z.enum([
  'ANTRE',
  'DIKERJAKAN',
  'MENUNGGU_SPAREPART',
  'MENUNGGU_APPROVAL_BIAYA',
  'SELESAI',
  'DIAMBIL',
  'DIBATALKAN',
]);

export type TicketStatus = z.infer<typeof TicketStatusSchema>;

/**
 * Intake (Flowchart 1 Step 1): POST /api/tickets
 */
export const CreateTicketRequestSchema = z.object({
  license_plate: z
    .string()
    .trim()
    .min(3, 'Plat nomor minimal 3 karakter')
    .max(20, 'Plat nomor maksimal 20 karakter'),
  customer_whatsapp: z
    .string()
    .trim()
    .min(9, 'Nomor WhatsApp minimal 9 digit')
    .max(20, 'Nomor WhatsApp maksimal 20 karakter'),
  customer_name_initial: z
    .string()
    .trim()
    .max(40, 'Inisial nama maksimal 40 karakter')
    .nullable()
    .optional(),
  complaint: z
    .string()
    .trim()
    .min(3, 'Keluhan singkat minimal 3 karakter')
    .max(500, 'Keluhan singkat maksimal 500 karakter'),
  mechanic_id: UuidSchema.nullable().optional(),
});

export type CreateTicketRequest = z.infer<typeof CreateTicketRequestSchema>;

export const CreateTicketResponseDtoSchema = z.object({
  id: UuidSchema,
  ticket_code: z.string().min(1),
  queue_date: IsoDateWibSchema,
  queue_number: z.number().int().positive(),
  ticket_status: TicketStatusSchema,
  license_plate: z.string().min(1),
  customer_name_initial: z.string().nullable(),
  complaint: z.string().min(1),
  tracking_token: z.string().min(1),
  tracking_url: z.string().url(),
  wa_link: z.string().url(),
  created_at: IsoDateTimeSchema,
});

export type CreateTicketResponseDto = z.infer<
  typeof CreateTicketResponseDtoSchema
>;

/**
 * Workshop Queue Board (Flowchart 1 Step 2): GET /api/tickets
 */
export const ListTicketsQuerySchema = z.object({
  status: TicketStatusSchema.optional(),
  date: IsoDateWibSchema.optional(),
  plate: z.string().trim().max(20).optional(),
});

export type ListTicketsQuery = z.infer<typeof ListTicketsQuerySchema>;

export const TicketBoardItemDtoSchema = z.object({
  id: UuidSchema,
  ticket_code: z.string().min(1),
  queue_date: IsoDateWibSchema,
  queue_number: z.number().int().positive(),
  license_plate: z.string().min(1),
  customer_name_initial: z.string().nullable(),
  complaint: z.string().min(1),
  ticket_status: TicketStatusSchema,
  has_pending_approval: z.boolean(),
  allowed_next_statuses: z.array(TicketStatusSchema),
  wa_link: z.string().url(),
  updated_at: IsoDateTimeSchema,
});

export type TicketBoardItemDto = z.infer<typeof TicketBoardItemDtoSchema>;

export const ListTicketsResponseDtoSchema = z.object({
  tickets: z.array(TicketBoardItemDtoSchema),
});

export type ListTicketsResponseDto = z.infer<
  typeof ListTicketsResponseDtoSchema
>;

/**
 * Ticket Items: POST /api/tickets/[id]/items
 */
export const AddTicketItemRequestSchema = z.object({
  item_name: z
    .string()
    .trim()
    .min(1, 'Nama item wajib diisi')
    .max(150, 'Nama item maksimal 150 karakter'),
  quantity: z
    .number()
    .int('Jumlah item harus bilangan bulat')
    .positive('Jumlah item minimal 1')
    .max(1000, 'Jumlah item maksimal 1000'),
  price: z
    .number()
    .finite('Harga item harus angka valid')
    .nonnegative('Harga item tidak boleh negatif')
    .max(100_000_000, 'Harga item melebihi batas maksimum'),
});

export type AddTicketItemRequest = z.infer<typeof AddTicketItemRequestSchema>;

export const TicketItemDtoSchema = z.object({
  id: UuidSchema,
  service_ticket_id: UuidSchema,
  item_name: z.string().min(1),
  quantity: z.number().int().positive(),
  price: z.number().nonnegative(),
  created_at: IsoDateTimeSchema,
});

export type TicketItemDto = z.infer<typeof TicketItemDtoSchema>;

export const PublicTicketItemDtoSchema = z.object({
  id: UuidSchema,
  item_name: z.string().min(1),
  quantity: z.number().int().positive(),
  price: z.number().nonnegative(),
});

export type PublicTicketItemDto = z.infer<typeof PublicTicketItemDtoSchema>;

/**
 * Status Audit Logs
 */
export const StatusLogDtoSchema = z.object({
  id: UuidSchema,
  previous_status: TicketStatusSchema.nullable(),
  new_status: TicketStatusSchema,
  changed_by: z.string().min(1),
  changed_at_note: z.string().nullable(),
  created_at: IsoDateTimeSchema,
});

export type StatusLogDto = z.infer<typeof StatusLogDtoSchema>;

export const PublicTimelineEntryDtoSchema = z.object({
  status: TicketStatusSchema,
  note: z.string().nullable(),
  created_at: IsoDateTimeSchema,
});

export type PublicTimelineEntryDto = z.infer<
  typeof PublicTimelineEntryDtoSchema
>;

/**
 * Staff Ticket Detail: GET /api/tickets/[id]
 */
export const TicketDetailDtoSchema = z.object({
  id: UuidSchema,
  workshop_id: UuidSchema,
  mechanic_id: UuidSchema.nullable(),
  ticket_code: z.string().min(1),
  queue_date: IsoDateWibSchema,
  queue_number: z.number().int().positive(),
  license_plate: z.string().min(1),
  customer_whatsapp: z.string().min(1),
  customer_name_initial: z.string().nullable(),
  complaint: z.string().min(1),
  ticket_status: TicketStatusSchema,
  tracking_token: z.string().min(1),
  tracking_url: z.string().url(),
  wa_link: z.string().url(),
  has_pending_approval: z.boolean(),
  allowed_next_statuses: z.array(TicketStatusSchema),
  ready_at: IsoDateTimeSchema.nullable(),
  picked_up_at: IsoDateTimeSchema.nullable(),
  created_at: IsoDateTimeSchema,
  updated_at: IsoDateTimeSchema,
  items: z.array(TicketItemDtoSchema),
  approvals: z.array(ApprovalDtoSchema),
  timeline: z.array(StatusLogDtoSchema),
});

export type TicketDetailDto = z.infer<typeof TicketDetailDtoSchema>;

/**
 * Status Transition: PATCH /api/tickets/[id]/status
 */
export const UpdateTicketStatusRequestSchema = z.object({
  expected_current_status: TicketStatusSchema.optional(),
  next_status: TicketStatusSchema,
  note: z.string().trim().max(300, 'Catatan maksimal 300 karakter').optional(),
});

export type UpdateTicketStatusRequest = z.infer<
  typeof UpdateTicketStatusRequestSchema
>;

export const UpdateTicketStatusResponseDtoSchema = z.object({
  id: UuidSchema,
  ticket_code: z.string().min(1),
  queue_date: IsoDateWibSchema,
  queue_number: z.number().int().positive(),
  license_plate: z.string().min(1),
  customer_name_initial: z.string().nullable(),
  complaint: z.string().min(1),
  ticket_status: TicketStatusSchema,
  has_pending_approval: z.boolean(),
  allowed_next_statuses: z.array(TicketStatusSchema),
  wa_link: z.string().url(),
  ready_at: IsoDateTimeSchema.nullable(),
  picked_up_at: IsoDateTimeSchema.nullable(),
  updated_at: IsoDateTimeSchema,
});

export type UpdateTicketStatusResponseDto = z.infer<
  typeof UpdateTicketStatusResponseDtoSchema
>;

/**
 * Public Zero-Install Tracker: GET /api/public/track/[token]
 * Strictly zero raw PII (no customer_whatsapp, masked license plate).
 */
export const PublicTicketDtoSchema = z.object({
  workshop_name: z.string().min(1),
  workshop_address: z.string().nullable(),
  ticket_code: z.string().min(1),
  queue_date: IsoDateWibSchema,
  queue_number: z.number().int().positive(),
  license_plate_masked: z.string().min(1),
  customer_name_initial: z.string().nullable(),
  complaint: z.string().min(1),
  ticket_status: TicketStatusSchema,
  ready_at: IsoDateTimeSchema.nullable(),
  picked_up_at: IsoDateTimeSchema.nullable(),
  items: z.array(PublicTicketItemDtoSchema),
  active_approval: PublicApprovalDtoSchema.nullable(),
  timeline: z.array(PublicTimelineEntryDtoSchema),
});

export type PublicTicketDto = z.infer<typeof PublicTicketDtoSchema>;

/**
 * [PLANNED / SEMIFINAL-FINAL] (T12) Contracts: US-05 & US-06
 */
export const TicketCountsByStatusSchema = z.object({
  ANTRE: z.number().int().nonnegative(),
  DIKERJAKAN: z.number().int().nonnegative(),
  MENUNGGU_SPAREPART: z.number().int().nonnegative(),
  MENUNGGU_APPROVAL_BIAYA: z.number().int().nonnegative(),
  SELESAI: z.number().int().nonnegative(),
  DIAMBIL: z.number().int().nonnegative(),
  DIBATALKAN: z.number().int().nonnegative(),
});

export type TicketCountsByStatus = z.infer<typeof TicketCountsByStatusSchema>;

export const DashboardSummaryDtoSchema = z.object({
  date_wib: IsoDateWibSchema,
  counts_by_status: TicketCountsByStatusSchema,
  total_tickets: z.number().int().nonnegative(),
  approved_additional_cost_total: z.number().nonnegative(),
});

export type DashboardSummaryDto = z.infer<typeof DashboardSummaryDtoSchema>;

export const HistoryQuerySchema = z.object({
  license_plate: z
    .string()
    .trim()
    .min(3, 'Parameter license_plate minimal 3 karakter')
    .max(20, 'Parameter license_plate maksimal 20 karakter'),
});

export type HistoryQuery = z.infer<typeof HistoryQuerySchema>;

export const HistoryTicketDtoSchema = z.object({
  id: UuidSchema,
  ticket_code: z.string().min(1),
  queue_date: IsoDateWibSchema,
  license_plate: z.string().min(1),
  complaint: z.string().min(1),
  ticket_status: TicketStatusSchema,
  approved_additional_cost_total: z.number().nonnegative(),
  created_at: IsoDateTimeSchema,
  ready_at: IsoDateTimeSchema.nullable(),
  picked_up_at: IsoDateTimeSchema.nullable(),
});

export type HistoryTicketDto = z.infer<typeof HistoryTicketDtoSchema>;

export const HistoryResponseDtoSchema = z.object({
  tickets: z.array(HistoryTicketDtoSchema),
});

export type HistoryResponseDto = z.infer<typeof HistoryResponseDtoSchema>;

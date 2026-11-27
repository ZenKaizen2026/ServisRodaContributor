// Contract Version: 1.0.0 (Fase 1 Baseline — Pending Gate 1 Approval)
// Sole Maintainer: arsitek (docs/.agents/arsitek.md)
// Pure TypeScript + Zod only.

import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common';

export const ApprovalStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ApprovalDecisionSchema = z.enum(['approved', 'rejected']);

export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const CreateApprovalRequestSchema = z.object({
  additional_cost_amount: z
    .number()
    .finite('Nominal biaya tambahan harus berupa angka valid')
    .positive('Biaya tambahan harus lebih besar dari 0')
    .max(100_000_000, 'Biaya tambahan melebihi batas maksimum'),
  description: z
    .string()
    .trim()
    .min(3, 'Deskripsi kerusakan tambahan minimal 3 karakter')
    .max(500, 'Deskripsi kerusakan tambahan maksimal 500 karakter'),
});

export type CreateApprovalRequest = z.infer<typeof CreateApprovalRequestSchema>;

export const ApprovalDtoSchema = z.object({
  id: UuidSchema,
  service_ticket_id: UuidSchema,
  additional_cost_amount: z.number().positive(),
  description: z.string().min(1),
  approval_status: ApprovalStatusSchema,
  customer_decided_at: IsoDateTimeSchema.nullable(),
  created_at: IsoDateTimeSchema,
});

export type ApprovalDto = z.infer<typeof ApprovalDtoSchema>;

export const PublicApprovalDtoSchema = z.object({
  id: UuidSchema,
  additional_cost_amount: z.number().positive(),
  description: z.string().min(1),
  approval_status: ApprovalStatusSchema,
  customer_decided_at: IsoDateTimeSchema.nullable(),
  created_at: IsoDateTimeSchema,
});

export type PublicApprovalDto = z.infer<typeof PublicApprovalDtoSchema>;

export const CreateApprovalResponseDtoSchema = z.object({
  approval: ApprovalDtoSchema,
  ticket_status: z.literal('MENUNGGU_APPROVAL_BIAYA'),
  approval_url: z.string().url(),
  wa_link: z.string().url(),
});

export type CreateApprovalResponseDto = z.infer<
  typeof CreateApprovalResponseDtoSchema
>;

export const DecideApprovalRequestSchema = z.object({
  decision: ApprovalDecisionSchema,
});

export type DecideApprovalRequest = z.infer<typeof DecideApprovalRequestSchema>;

export const DecideApprovalResponseDtoSchema = z.object({
  approval_id: UuidSchema,
  approval_status: ApprovalDecisionSchema,
  customer_decided_at: IsoDateTimeSchema,
  ticket_status: z.literal('DIKERJAKAN'),
});

export type DecideApprovalResponseDto = z.infer<
  typeof DecideApprovalResponseDtoSchema
>;

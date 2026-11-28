// Contract Version: 1.0.0 (Fase 1 Baseline — Pending Gate 1 Approval)
// Sole Maintainer: arsitek (docs/.agents/arsitek.md)
// Pure TypeScript + Zod only.

import { z } from 'zod';
import { UuidSchema } from './common';

export const StaffRoleSchema = z.enum(['owner', 'admin', 'mechanic']);

export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const StaffLoginRequestSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  password: z
    .string()
    .min(6, 'Password minimal 6 karakter')
    .max(128, 'Password maksimal 128 karakter'),
});

export type StaffLoginRequest = z.infer<typeof StaffLoginRequestSchema>;

export const StaffSessionDtoSchema = z.object({
  user_id: UuidSchema,
  workshop_id: UuidSchema,
  workshop_name: z.string().min(1),
  role: StaffRoleSchema,
});

export type StaffSessionDto = z.infer<typeof StaffSessionDtoSchema>;

export const StaffLogoutResponseDtoSchema = z.object({
  logged_out: z.literal(true),
});

export type StaffLogoutResponseDto = z.infer<
  typeof StaffLogoutResponseDtoSchema
>;

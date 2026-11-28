// Contract Version: 1.0.0 (Fase 1 Baseline — Pending Gate 1 Approval)
// Sole Maintainer: arsitek (docs/.agents/arsitek.md)
// Pure TypeScript + Zod only. Zero imports from src/server/* or @supabase/*.

import { z } from 'zod';

/**
 * 13 standardized application error codes shared across Backend, OpenAPI, and Frontend.
 */
export const ErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'INVALID_STATUS_TRANSITION',
  'STALE_TICKET_STATE',
  'PENDING_APPROVAL_UNRESOLVED',
  'APPROVAL_ALREADY_DECIDED',
  'PENDING_APPROVAL_EXISTS',
  'TICKET_LOCKED',
  'IDEMPOTENCY_KEY_REUSED',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
]);

export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ERROR_HTTP_STATUS: Readonly<Record<ErrorCode, number>> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_STATUS_TRANSITION: 409,
  STALE_TICKET_STATE: 409,
  PENDING_APPROVAL_UNRESOLVED: 409,
  APPROVAL_ALREADY_DECIDED: 409,
  PENDING_APPROVAL_EXISTS: 409,
  TICKET_LOCKED: 409,
  IDEMPOTENCY_KEY_REUSED: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export const ApiErrorDetailSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string().min(1),
  fields: z.record(z.string(), z.array(z.string())).optional(),
  requestId: z.string().min(1),
});

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>;

export const ApiErrorSchema = z.object({
  error: ApiErrorDetailSchema,
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

export function createApiSuccessSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    data: dataSchema,
  });
}

export interface ApiSuccess<T> {
  data: T;
}

export type ApiResult<T> = ApiSuccess<T> | ApiError;

/**
 * Shared primitive validation schemas.
 */
export const UuidSchema = z.string().uuid();

export const IsoDateTimeSchema = z.string().datetime({ offset: true });

export const IsoDateWibSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal harus berformat YYYY-MM-DD (WIB)');

export const IndonesianPhoneE164Schema = z
  .string()
  .regex(
    /^628\d{8,12}$/,
    'Nomor WhatsApp harus berformat E.164 Indonesia (628xxxxxxxxx)'
  );

export const TrackingTokenSchema = z
  .string()
  .min(16, 'Token pelacakan tidak valid')
  .max(64, 'Token pelacakan tidak valid')
  .regex(/^[A-Za-z0-9_-]+$/, 'Format token pelacakan tidak valid');

export const IdempotencyKeySchema = z
  .string()
  .trim()
  .min(8, 'X-Idempotency-Key minimal 8 karakter')
  .max(128, 'X-Idempotency-Key maksimal 128 karakter');

export const HealthCheckDtoSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['connected', 'disconnected']),
  timestamp: IsoDateTimeSchema,
});

export type HealthCheckDto = z.infer<typeof HealthCheckDtoSchema>;

/**
 * Typed domain/application error carried between modules and Route Handlers.
 */
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly httpStatus: number;
  public readonly fields: Record<string, string[]> | undefined;

  public constructor(
    code: ErrorCode,
    message: string,
    fields?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = ERROR_HTTP_STATUS[code];
    this.fields = fields;
  }
}

import 'server-only';

import { z } from 'zod';
import {
  AppError,
  ERROR_HTTP_STATUS,
  ErrorCodeSchema,
  type ApiError,
  type ErrorCode,
  type RateLimiterPort,
  type StaffAuthPort,
} from '@/contracts';

const ErrorFieldsSchema = z.record(z.string(), z.array(z.string()));

function parseSafeFields(rawFields: unknown): Record<string, string[]> | undefined {
  if (rawFields === undefined || rawFields === null || Array.isArray(rawFields)) {
    return undefined;
  }
  const parsed = ErrorFieldsSchema.safeParse(rawFields);
  return parsed.success ? parsed.data : undefined;
}

function extractAppError(err: unknown): {
  code: ErrorCode;
  message: string;
  httpStatus: number;
  fields?: Record<string, string[]>;
} | null {
  if (err instanceof AppError) {
    const fields = parseSafeFields(err.fields);
    return {
      code: err.code,
      message: err.message,
      httpStatus: ERROR_HTTP_STATUS[err.code],
      ...(fields ? { fields } : {}),
    };
  }
  if (
    err instanceof Error ||
    (typeof err === 'object' &&
      err !== null &&
      'name' in err &&
      (err as { name?: unknown }).name === 'AppError')
  ) {
    const candidate = err as {
      name?: unknown;
      code?: unknown;
      message?: unknown;
      httpStatus?: unknown;
      fields?: unknown;
    };
    if (candidate.name !== 'AppError') {
      return null;
    }
    const parsedCode = ErrorCodeSchema.safeParse(candidate.code);
    if (parsedCode.success) {
      const expectedStatus = ERROR_HTTP_STATUS[parsedCode.data];
      const rawStatus = candidate.httpStatus;
      const httpStatus =
        typeof rawStatus === 'number' &&
        Number.isInteger(rawStatus) &&
        rawStatus >= 400 &&
        rawStatus <= 599 &&
        rawStatus === expectedStatus
          ? rawStatus
          : expectedStatus;
      const message =
        typeof candidate.message === 'string' && candidate.message.length > 0
          ? candidate.message
          : 'Terjadi kesalahan pada permintaan.';
      const fields = parseSafeFields(candidate.fields);
      return {
        code: parsedCode.data,
        message,
        httpStatus,
        ...(fields ? { fields } : {}),
      };
    }
  }
  return null;
}
import { NextResponse } from 'next/server';
import { SupabaseStaffAuthAdapter } from './auth-adapter';
import { createSupabaseAdminClient, createSupabaseSsrClient } from './client';
import { InMemoryRateLimiter } from './rate-limiter';

export interface AuthRouteRuntime {
  createStaffAuth: (responseHeaders?: Headers) => Promise<StaffAuthPort>;
  rateLimiter: RateLimiterPort;
}

const sharedRateLimiter = new InMemoryRateLimiter();

const defaultAuthRuntime: AuthRouteRuntime = {
  async createStaffAuth(responseHeaders?: Headers): Promise<StaffAuthPort> {
    const [ssrClient, adminClient] = await Promise.all([
      createSupabaseSsrClient(responseHeaders),
      Promise.resolve(createSupabaseAdminClient()),
    ]);

    return new SupabaseStaffAuthAdapter({ ssrClient, adminClient });
  },
  rateLimiter: sharedRateLimiter,
};

const AUTH_OVERRIDE_KEY = Symbol.for('servisroda.db.authRuntimeOverride');

interface GlobalAuthStore {
  [AUTH_OVERRIDE_KEY]?: Partial<AuthRouteRuntime> | null;
}

function getAuthStore(): GlobalAuthStore {
  return globalThis as GlobalAuthStore;
}

export function setAuthRuntimeOverride(
  override: Partial<AuthRouteRuntime> | null
): void {
  getAuthStore()[AUTH_OVERRIDE_KEY] = override;
}

export function getAuthRuntime(): AuthRouteRuntime {
  const runtimeOverride = getAuthStore()[AUTH_OVERRIDE_KEY] ?? null;
  return {
    createStaffAuth:
      runtimeOverride?.createStaffAuth ?? defaultAuthRuntime.createStaffAuth,
    rateLimiter:
      runtimeOverride?.rateLimiter ?? defaultAuthRuntime.rateLimiter,
  };
}

export function createErrorResponse(
  error: unknown,
  requestId: string
): NextResponse<ApiError> {
  const appError = extractAppError(error);
  if (appError) {
    return NextResponse.json(
      {
        error: {
          code: appError.code,
          message: appError.message,
          ...(appError.fields ? { fields: appError.fields } : {}),
          requestId,
        },
      },
      {
        status: appError.httpStatus,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    );
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Terjadi kesalahan internal pada server.',
        requestId,
      },
    },
    {
      status: 500,
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}

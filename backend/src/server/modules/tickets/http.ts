import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  AppError,
  ERROR_HTTP_STATUS,
  ErrorCodeSchema,
  type ApiError,
  type ApiSuccess,
  type ErrorCode,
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

export function jsonSuccess<T>(data: T, status = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json(
    { data },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}

export function jsonError(err: unknown): NextResponse<ApiError> {
  const requestId = crypto.randomUUID();
  const appError = extractAppError(err);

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
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const errorName = err instanceof Error ? err.name : 'UnknownError';
  console.error('[tickets-api] unexpected error', {
    requestId,
    errorName,
  });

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
        'Cache-Control': 'no-store',
      },
    }
  );
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Body JSON tidak valid atau kosong.');
  }
}

export function extractClientIp(headerList: Headers): string {
  const forwarded = headerList.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first && first.length > 0) {
      return first;
    }
  }

  const realIp = headerList.get('x-real-ip')?.trim();
  if (realIp && realIp.length > 0) {
    return realIp;
  }

  return 'unknown';
}

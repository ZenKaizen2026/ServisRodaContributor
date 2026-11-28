import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  AppError,
  ERROR_HTTP_STATUS,
  ErrorCodeSchema,
  type ApiErrorDetail,
  type ErrorCode,
} from '@/contracts';
import { getApprovalsDeps } from './runtime';
import { createCostApproval, decideCostApproval, redactPii } from './service';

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

function extractRequestId(headersList: Headers): string {
  const fromHeader = headersList.get('x-request-id')?.trim();
  return fromHeader && fromHeader.length > 0 ? fromHeader : crypto.randomUUID();
}

function extractClientIp(headersList: Headers): string {
  const forwardedFor = headersList.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }
  const realIp = headersList.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }
  return 'unknown-client';
}

function extractRequestOrigin(
  request: NextRequest,
  headersList: Headers
): string {
  const host = headersList.get('x-forwarded-host') ?? headersList.get('host');
  if (host) {
    const proto = headersList.get('x-forwarded-proto') ?? 'http';
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

async function parseJsonBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(
      'VALIDATION_ERROR',
      'Body permintaan harus berupa JSON yang valid'
    );
  }
}

function toErrorResponse(err: unknown, requestId: string): NextResponse {
  const appError = extractAppError(err);
  if (appError) {
    const errorDetail: ApiErrorDetail = {
      code: appError.code,
      message: appError.message,
      ...(appError.fields ? { fields: appError.fields } : {}),
      requestId,
    };
    return NextResponse.json(
      { error: errorDetail },
      {
        status: appError.httpStatus,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const safeMessage = redactPii(
    err instanceof Error ? err.message : 'Unexpected internal error'
  );
  console.error(
    JSON.stringify({
      level: 'error',
      module: 'approvals.http',
      requestId,
      message: safeMessage,
    })
  );

  const internalError: ApiErrorDetail = {
    code: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan internal server',
    requestId,
  };
  return NextResponse.json(
    { error: internalError },
    {
      status: 500,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}

export async function handleCreateApprovalRequest(
  request: NextRequest,
  params: { id: string },
  incomingHeaders: Headers = request.headers
): Promise<NextResponse> {
  const requestId = extractRequestId(incomingHeaders);

  try {
    const body = await parseJsonBody(request);
    const deps = getApprovalsDeps();
    const data = await createCostApproval(deps, {
      ticketId: params.id,
      body,
      appBaseUrl: extractRequestOrigin(request, incomingHeaders),
    });

    return NextResponse.json(
      { data },
      {
        status: 201,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    return toErrorResponse(err, requestId);
  }
}

export async function handleDecideApprovalRequest(
  request: NextRequest,
  params: { token: string; approvalId: string },
  incomingHeaders: Headers = request.headers
): Promise<NextResponse> {
  const requestId = extractRequestId(incomingHeaders);

  try {
    const body = await parseJsonBody(request);
    const deps = getApprovalsDeps();
    const data = await decideCostApproval(deps, {
      trackingToken: params.token,
      approvalId: params.approvalId,
      body,
      clientIp: extractClientIp(incomingHeaders),
    });

    return NextResponse.json(
      { data },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    return toErrorResponse(err, requestId);
  }
}

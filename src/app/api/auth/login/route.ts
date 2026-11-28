import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { AppError, StaffLoginRequestSchema } from '@/contracts';
import {
  AUTH_LOGIN_RATE_LIMIT_POLICY,
  extractClientIp,
} from '@/server/db/rate-limiter';
import { createErrorResponse, getAuthRuntime } from '@/server/db/runtime';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const requestId = randomUUID();

  try {
    const runtime = getAuthRuntime();
    const clientIp = extractClientIp(request.headers);
    const rateCheck = await runtime.rateLimiter.check(
      clientIp,
      AUTH_LOGIN_RATE_LIMIT_POLICY
    );

    if (!rateCheck.allowed) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((rateCheck.reset_at_epoch_ms - Date.now()) / 1000)
      );

      return NextResponse.json(
        {
          error: {
            code: 'RATE_LIMITED' as const,
            message:
              'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat.',
            requestId,
          },
        },
        {
          status: 429,
          headers: {
            'Cache-Control': 'private, no-store',
            'Retry-After': String(retryAfterSeconds),
          },
        }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new AppError(
        'VALIDATION_ERROR',
        'Payload JSON login tidak valid atau kosong.'
      );
    }

    const parsed = StaffLoginRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors;
      const fields: Record<string, string[]> = {};
      for (const [key, messages] of Object.entries(flattened)) {
        if (messages && messages.length > 0) {
          fields[key] = messages;
        }
      }

      throw new AppError(
        'VALIDATION_ERROR',
        'Format email atau password login staf tidak valid.',
        fields
      );
    }

    const responseHeaders = new Headers({
      'Cache-Control': 'private, no-store',
    });
    const staffAuth = await runtime.createStaffAuth(responseHeaders);
    const session = await staffAuth.loginStaff(parsed.data);

    return NextResponse.json(
      { data: session },
      {
        status: 200,
        headers: responseHeaders,
      }
    );
  } catch (error) {
    return createErrorResponse(error, requestId);
  }
}

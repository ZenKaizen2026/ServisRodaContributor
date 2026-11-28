import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createErrorResponse, getAuthRuntime } from '@/server/db/runtime';

export const dynamic = 'force-dynamic';

export async function POST() {
  const requestId = randomUUID();

  try {
    const responseHeaders = new Headers({
      'Cache-Control': 'private, no-store',
    });
    const runtime = getAuthRuntime();
    const staffAuth = await runtime.createStaffAuth(responseHeaders);
    const result = await staffAuth.logoutStaff();

    return NextResponse.json(
      { data: result },
      {
        status: 200,
        headers: responseHeaders,
      }
    );
  } catch (error) {
    return createErrorResponse(error, requestId);
  }
}

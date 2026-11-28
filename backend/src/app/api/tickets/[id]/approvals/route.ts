import { headers } from 'next/headers';
import type { NextRequest } from 'next/server';
import { handleCreateApprovalRequest } from '@/server/modules/approvals';

export const dynamic = 'force-dynamic';

async function safeReadHeaders(request: NextRequest): Promise<Headers> {
  try {
    return await headers();
  } catch {
    return request.headers;
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const [params, incomingHeaders] = await Promise.all([
    context.params,
    safeReadHeaders(request),
  ]);

  return handleCreateApprovalRequest(request, params, incomingHeaders);
}

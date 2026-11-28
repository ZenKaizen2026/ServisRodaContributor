import { headers } from 'next/headers';
import {
  createTicket,
  getTicketsDeps,
  jsonError,
  jsonSuccess,
  listTickets,
  parseJsonBody,
} from '@/server/modules/tickets';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const headerList = await headers();
    const idempotencyKey = headerList.get('x-idempotency-key');
    const body = await parseJsonBody(request);
    const result = await createTicket(getTicketsDeps(), {
      body,
      idempotencyKey,
    });
    return jsonSuccess(result.ticket, 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const result = await listTickets(getTicketsDeps(), {
      status: url.searchParams.get('status') ?? undefined,
      date: url.searchParams.get('date') ?? undefined,
      plate: url.searchParams.get('plate') ?? undefined,
    });
    return jsonSuccess(result, 200);
  } catch (err) {
    return jsonError(err);
  }
}

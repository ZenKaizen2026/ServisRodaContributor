import {
  addTicketItem,
  getTicketsDeps,
  jsonError,
  jsonSuccess,
  parseJsonBody,
} from '@/server/modules/tickets';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const item = await addTicketItem(getTicketsDeps(), {
      ticketId: id,
      body,
    });
    return jsonSuccess(item, 201);
  } catch (err) {
    return jsonError(err);
  }
}

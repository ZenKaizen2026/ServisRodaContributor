import {
  getTicketsDeps,
  jsonError,
  jsonSuccess,
  parseJsonBody,
  updateTicketStatus,
} from '@/server/modules/tickets';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const updated = await updateTicketStatus(getTicketsDeps(), {
      ticketId: id,
      body,
    });
    return jsonSuccess(updated, 200);
  } catch (err) {
    return jsonError(err);
  }
}

import {
  getTicketDetail,
  getTicketsDeps,
  jsonError,
  jsonSuccess,
} from '@/server/modules/tickets';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const detail = await getTicketDetail(getTicketsDeps(), id);
    return jsonSuccess(detail, 200);
  } catch (err) {
    return jsonError(err);
  }
}

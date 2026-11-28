import { headers } from 'next/headers';
import {
  extractClientIp,
  getPublicTrack,
  getTicketsDeps,
  jsonError,
  jsonSuccess,
} from '@/server/modules/tickets';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const headerList = await headers();
    const clientIp = extractClientIp(headerList);
    const publicTicket = await getPublicTrack(getTicketsDeps(), {
      token,
      clientIp,
    });
    return jsonSuccess(publicTicket, 200);
  } catch (err) {
    return jsonError(err);
  }
}

import {
  getHealthStatus,
  getTicketsDeps,
  jsonError,
  jsonSuccess,
} from '@/server/modules/tickets';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const health = await getHealthStatus(getTicketsDeps());
    return jsonSuccess(health, 200);
  } catch (err) {
    return jsonError(err);
  }
}

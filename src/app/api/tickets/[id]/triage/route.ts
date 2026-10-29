import { NextResponse } from 'next/server';
import { parseId, route } from '@/lib/api';
import { getTicketDetail, runTriage } from '@/lib/tickets';

// POST /api/tickets/:id/triage — re-run classification (e.g. after the model was down). Admin overrides are kept.
export const POST = route<{ id: string }>({ roles: ['admin'] }, async (_req, { session, params }) => {
  const id = parseId(params.id);
  await getTicketDetail(id, session); // 404 if it doesn't exist
  await runTriage(id);
  return NextResponse.json({ ticket: await getTicketDetail(id, session) });
});

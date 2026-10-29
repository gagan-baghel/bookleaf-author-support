import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, parseId, parseJson, route } from '@/lib/api';
import { CATEGORY_KEYS, PRIORITY_KEYS, STATUS_KEYS } from '@/lib/domain';
import { getTicketDetail, updateTicket } from '@/lib/tickets';

// GET /api/tickets/:id — the ticket and its conversation. Authors see only their own, without internal notes.
export const GET = route<{ id: string }>({}, async (_req, { session, params }) => {
  return NextResponse.json({ ticket: await getTicketDetail(parseId(params.id), session) });
});

const patchBody = z
  .object({
    status: z.enum(STATUS_KEYS),
    category: z.enum(CATEGORY_KEYS),
    priority: z.enum(PRIORITY_KEYS),
    assignedTo: z.number().int().positive().nullable(), // null = unassign
  })
  .partial()
  .strict();

// PATCH /api/tickets/:id — admins update status, override category/priority, or (un)assign.
export const PATCH = route<{ id: string }>({ roles: ['admin'] }, async (req, { session, params }) => {
  const id = parseId(params.id);
  const patch = await parseJson(req, patchBody);
  if (Object.keys(patch).length === 0) throw new ApiError(400, 'empty_update', 'Nothing to update.');
  await updateTicket(id, patch);
  return NextResponse.json({ ticket: await getTicketDetail(id, session) });
});

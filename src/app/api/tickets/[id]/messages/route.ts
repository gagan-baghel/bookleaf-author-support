import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseId, parseJson, route } from '@/lib/api';
import { STATUS_KEYS } from '@/lib/domain';
import { addMessage, getTicketDetail } from '@/lib/tickets';

const body = z.string().trim().min(1, 'Message cannot be empty').max(5000);

// Authors can only post a plain follow-up; .strict() rejects attempts to set internal/status.
const authorBody = z.object({ body }).strict();
const adminBody = z
  .object({
    body,
    internal: z.boolean().default(false), // true = internal note, never shown to the author
    status: z.enum(STATUS_KEYS).optional(), // status to set after a public reply
  })
  .strict();

// POST /api/tickets/:id/messages — author follow-up, admin reply, or admin internal note.
export const POST = route<{ id: string }>({}, async (req, { session, params }) => {
  const id = parseId(params.id);
  const input = await parseJson(req, session.role === 'admin' ? adminBody : authorBody);
  await addMessage(id, session, input);
  return NextResponse.json({ ticket: await getTicketDetail(id, session) }, { status: 201 });
});

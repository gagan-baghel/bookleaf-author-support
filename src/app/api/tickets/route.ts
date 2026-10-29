import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import { parseJson, parseQuery, route } from '@/lib/api';
import { CATEGORY_KEYS, PRIORITY_KEYS, STATUS_KEYS } from '@/lib/domain';
import { createTicket, listAdminTickets, listAuthorTickets, runTriage } from '@/lib/tickets';

const isoDate = z.iso.date('Use a valid date in YYYY-MM-DD format');

const listQuery = z.object({
  status: z.enum([...STATUS_KEYS, 'unresolved']).optional(),
  category: z.enum([...CATEGORY_KEYS, 'unclassified']).optional(),
  priority: z.enum(PRIORITY_KEYS).optional(),
  assigned: z.enum(['me', 'unassigned']).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

// GET /api/tickets — authors: their own tickets. Admins: the queue, filterable, most urgent first.
export const GET = route({}, async (req, { session }) => {
  if (session.role === 'author') {
    return NextResponse.json({ tickets: await listAuthorTickets(session.authorId!) });
  }
  return NextResponse.json({ tickets: await listAdminTickets(parseQuery(req, listQuery), session) });
});

const createBody = z.object({
  bookId: z.string().trim().min(1).max(20).nullable(), // null = General / Account level
  subject: z.string().trim().min(5, 'Subject must be at least 5 characters').max(150),
  description: z.string().trim().min(20, 'Please describe the issue in at least 20 characters').max(5000),
  attachmentName: z.string().trim().max(255).nullish(),
});

// POST /api/tickets — authors raise a ticket. It is saved first; AI triage runs after the response is sent.
export const POST = route({ roles: ['author'] }, async (req, { session }) => {
  const ticket = await createTicket(session, await parseJson(req, createBody));
  after(() => runTriage(ticket.id).catch((err) => console.error(`Triage failed for ticket ${ticket.id}`, err)));
  return NextResponse.json({ ticket }, { status: 201 });
});

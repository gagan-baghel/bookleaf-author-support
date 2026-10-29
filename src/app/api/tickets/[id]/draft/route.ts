import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseId, parseJson, route } from '@/lib/api';
import { getDraft } from '@/lib/tickets';

const body = z.object({ regenerate: z.boolean().default(false) }).strict();

// POST /api/tickets/:id/draft — the suggested reply. Cached until the author writes again,
// unless { "regenerate": true }. Falls back to a policy template when the model is unavailable.
export const POST = route<{ id: string }>({ roles: ['admin'] }, async (req, { session, params }) => {
  const { regenerate } = await parseJson(req, body);
  return NextResponse.json({ draft: await getDraft(parseId(params.id), session, regenerate) });
});

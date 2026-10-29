import { NextResponse } from 'next/server';
import { route } from '@/lib/api';
import { LLM_MODEL, llmConfigured } from '@/lib/ai/llm';
import { queueStats } from '@/lib/tickets';

// GET /api/stats — queue health and the last 24h of model usage, for the admin dashboard header.
export const GET = route({ roles: ['admin'] }, async (_req, { session }) => {
  return NextResponse.json({ ...(await queueStats(session)), model: llmConfigured() ? LLM_MODEL : null });
});

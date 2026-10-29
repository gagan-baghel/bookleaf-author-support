import { NextResponse } from 'next/server';
import { route } from '@/lib/api';

// GET /api/auth/me — the logged-in user.
export const GET = route({}, async (_req, { session }) => NextResponse.json({ user: session }));

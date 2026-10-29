import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth';

// POST /api/auth/logout — clears the session cookie. Idempotent, so no auth required.
export async function POST() {
  const res = new NextResponse(null, { status: 204 });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

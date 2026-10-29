import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ApiError, errorResponse, parseJson } from '@/lib/api';
import { createSessionToken, sessionCookie, verifyPassword, type Session } from '@/lib/auth';
import { sql } from '@/lib/db';

const schema = z.object({
  email: z.email().transform((e) => e.trim().toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

// POST /api/auth/login — public. Sets the session cookie and also returns the token for API clients.
export async function POST(req: NextRequest) {
  try {
    const { email, password } = await parseJson(req, schema);
    const [user] = await sql`SELECT id, email, name, role, author_id, password_hash FROM users WHERE email = ${email}`;
    // Same message for unknown email and wrong password, so the endpoint can't be used to probe accounts.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect.');
    }
    const session: Session = { userId: user.id, role: user.role, authorId: user.authorId, name: user.name, email: user.email };
    const token = await createSessionToken(session);
    const res = NextResponse.json({ user: session, token });
    res.cookies.set(sessionCookie(token));
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}

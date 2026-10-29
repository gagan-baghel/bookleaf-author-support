import { NextResponse, type NextRequest } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';

const PUBLIC_API = ['/api/auth/login', '/api/auth/logout'];
const home = (role: string) => (role === 'admin' ? '/admin' : '/author');

/**
 * First line of defence: no session, no access — for every API route and portal page.
 * Fine-grained checks (role per endpoint, ticket ownership) happen in `route()` and the ticket service.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_API.includes(pathname)) return NextResponse.next();

  const session = await getSessionFromRequest(req);

  if (pathname.startsWith('/api/')) {
    return session
      ? NextResponse.next()
      : NextResponse.json({ error: { code: 'unauthenticated', message: 'Please log in to continue.' } }, { status: 401 });
  }

  if (pathname === '/login') {
    return session ? NextResponse.redirect(new URL(home(session.role), req.url)) : NextResponse.next();
  }
  if (!session) return NextResponse.redirect(new URL('/login', req.url));

  // Each role has its own portal; send people to theirs.
  const portal = home(session.role);
  if (pathname === '/' || !pathname.startsWith(portal)) return NextResponse.redirect(new URL(portal, req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/author/:path*', '/admin/:path*', '/api/:path*'],
};

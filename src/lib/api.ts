import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { getSessionFromRequest, type Session } from './auth';
import type { Role } from './domain';

/** Error with an HTTP status and a stable machine-readable code. Thrown anywhere, rendered by `route`. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = 'Resource') => new ApiError(404, 'not_found', `${what} not found.`);

type Ctx<P> = { session: Session; params: P };

/**
 * Wraps a route handler with authentication, role checks and consistent error responses.
 * Every protected endpoint goes through here, so no handler can forget the auth check.
 *
 *   export const GET = route({ roles: ['admin'] }, async (req, { session, params }) => ...)
 */
export function route<P = Record<string, never>>(
  opts: { roles?: Role[] },
  handler: (req: NextRequest, ctx: Ctx<P>) => Promise<Response>,
) {
  return async (req: NextRequest, { params }: { params: Promise<P> }) => {
    try {
      const session = await getSessionFromRequest(req);
      if (!session) throw new ApiError(401, 'unauthenticated', 'Please log in to continue.');
      if (opts.roles && !opts.roles.includes(session.role)) {
        throw new ApiError(403, 'forbidden', 'You do not have access to this resource.');
      }
      return await handler(req, { session, params: await params });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: 'validation_error',
          message: 'Some fields are missing or invalid.',
          details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
        },
      },
      { status: 400 },
    );
  }
  console.error('Unhandled API error', err);
  return NextResponse.json(
    { error: { code: 'internal_error', message: 'Something went wrong on our side. Please try again.' } },
    { status: 500 },
  );
}

export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  return schema.parse(body);
}

export function parseQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

/** Route params like /tickets/:id must be positive integers. */
export function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'invalid_id', 'Ticket id must be a positive integer.');
  return id;
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseQuery, route } from '@/lib/api';
import { sql } from '@/lib/db';

const adminQuery = z.object({ authorId: z.string().max(20).optional() });

// GET /api/books — authors get their own books; admins get all books, optionally ?authorId=AUTH001.
export const GET = route({}, async (req, { session }) => {
  const authorId = session.role === 'author' ? session.authorId : parseQuery(req, adminQuery).authorId;
  const books = await sql`
    SELECT * FROM books
    ${authorId ? sql`WHERE author_id = ${authorId}` : sql``}
    ORDER BY publication_date DESC NULLS FIRST, id`;
  return NextResponse.json({ books });
});

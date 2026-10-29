import { ApiError, notFound } from './api';
import type { Session } from './auth';
import { sql } from './db';
import type { Category, Priority, Status } from './domain';
import { bookFacts, draftReply, type DraftBook } from './ai/draft';
import { triageTicket } from './ai/triage';

/**
 * Ticket data access and business rules. Route handlers stay thin: they validate input,
 * call one function here, and return its result. Access control lives here too, so every
 * caller gets it for free.
 */

const PRIORITY_RANK = sql`CASE t.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 1 END`;
const UNRESOLVED = ['open', 'in_progress'];

// The last public message decides whose turn it is: no replies yet, or author spoke last = waiting on BookLeaf.
const AWAITING_REPLY = sql`COALESCE((
  SELECT m.sender_role = 'author' FROM ticket_messages m
  WHERE m.ticket_id = t.id AND NOT m.is_internal ORDER BY m.created_at DESC, m.id DESC LIMIT 1), true)`;

// ---------------- Reads ----------------

export async function listAuthorTickets(authorId: string) {
  return sql`
    SELECT t.id, t.subject, t.status, t.book_id, b.title AS book_title, b.cover_url AS book_cover_url, t.created_at, t.updated_at,
           NOT ${AWAITING_REPLY} AS has_team_reply
    FROM tickets t LEFT JOIN books b ON b.id = t.book_id
    WHERE t.author_id = ${authorId}
    ORDER BY t.updated_at DESC`;
}

export type AdminTicketFilters = {
  status?: Status | 'unresolved';
  category?: Category | 'unclassified';
  priority?: Priority;
  assigned?: 'me' | 'unassigned';
  from?: string; // YYYY-MM-DD, inclusive
  to?: string; // YYYY-MM-DD, inclusive
  q?: string;
  limit: number;
};

export async function listAdminTickets(f: AdminTicketFilters, session: Session) {
  return sql`
    SELECT t.id, t.subject, t.status, t.category, t.priority, t.category_source, t.priority_source,
           t.created_at, t.updated_at, t.book_id, b.title AS book_title, b.cover_url AS book_cover_url,
           t.author_id, a.name AS author_name, t.assigned_to, u.name AS assignee_name,
           ${AWAITING_REPLY} AS awaiting_reply
    FROM tickets t
    JOIN authors a ON a.id = t.author_id
    LEFT JOIN books b ON b.id = t.book_id
    LEFT JOIN users u ON u.id = t.assigned_to
    WHERE true
      ${f.status === 'unresolved' ? sql`AND t.status IN ${sql(UNRESOLVED)}` : f.status ? sql`AND t.status = ${f.status}` : sql``}
      ${f.category === 'unclassified' ? sql`AND t.category IS NULL` : f.category ? sql`AND t.category = ${f.category}` : sql``}
      ${f.priority ? sql`AND t.priority = ${f.priority}` : sql``}
      ${f.assigned === 'me' ? sql`AND t.assigned_to = ${session.userId}` : f.assigned === 'unassigned' ? sql`AND t.assigned_to IS NULL` : sql``}
      ${f.from ? sql`AND t.created_at >= ${f.from}::date` : sql``}
      ${f.to ? sql`AND t.created_at < ${f.to}::date + 1` : sql``}
      ${f.q ? sql`AND (t.subject ILIKE ${'%' + f.q + '%'} OR a.name ILIKE ${'%' + f.q + '%'} OR b.title ILIKE ${'%' + f.q + '%'})` : sql``}
    ORDER BY (t.status IN ${sql(UNRESOLVED)}) DESC, ${PRIORITY_RANK}, t.created_at ASC
    LIMIT ${f.limit}`;
}

export async function queueStats(session: Session) {
  const [row] = await sql`
    SELECT
      count(*) FILTER (WHERE t.status IN ${sql(UNRESOLVED)})::int AS unresolved,
      count(*) FILTER (WHERE t.status IN ${sql(UNRESOLVED)} AND t.assigned_to = ${session.userId})::int AS mine,
      count(*) FILTER (WHERE t.status IN ${sql(UNRESOLVED)} AND t.priority = 'critical')::int AS critical,
      count(*) FILTER (WHERE t.status IN ${sql(UNRESOLVED)} AND t.assigned_to IS NULL)::int AS unassigned,
      count(*) FILTER (WHERE t.status IN ${sql(UNRESOLVED)} AND ${AWAITING_REPLY}
                       AND t.updated_at < now() - interval '48 hours')::int AS waiting_over_48h
    FROM tickets t`;
  const [ai] = await sql`
    SELECT count(*)::int AS calls, count(*) FILTER (WHERE NOT ok)::int AS failures,
           COALESCE(sum(input_tokens), 0)::int AS input_tokens, COALESCE(sum(output_tokens), 0)::int AS output_tokens,
           COALESCE(round(avg(latency_ms)), 0)::int AS avg_latency_ms
    FROM ai_calls WHERE created_at > now() - interval '24 hours'`;
  return { queue: row, ai24h: ai };
}

/** Loads a ticket the caller is allowed to see. Authors get 404 (not 403) for others' tickets. */
async function loadTicket(id: number, session: Session) {
  const [ticket] = await sql`
    SELECT t.*, a.name AS author_name, a.email AS author_email, u.name AS assignee_name
    FROM tickets t
    JOIN authors a ON a.id = t.author_id
    LEFT JOIN users u ON u.id = t.assigned_to
    WHERE t.id = ${id}`;
  if (!ticket || (session.role === 'author' && ticket.authorId !== session.authorId)) throw notFound('Ticket');
  return ticket;
}

async function loadBook(bookId: string | null) {
  if (!bookId) return null;
  const [book] = await sql`SELECT * FROM books WHERE id = ${bookId}`;
  return (book as unknown as DraftBook & { authorId: string }) ?? null;
}

export async function getTicketDetail(id: number, session: Session) {
  const t = await loadTicket(id, session);
  const isAdmin = session.role === 'admin';
  const [book, messages] = await Promise.all([
    loadBook(t.bookId),
    sql`
      SELECT m.id, m.body, m.sender_role, m.is_internal, m.created_at, u.name AS sender_name
      FROM ticket_messages m JOIN users u ON u.id = m.sender_id
      WHERE m.ticket_id = ${id} ${isAdmin ? sql`` : sql`AND NOT m.is_internal`}
      ORDER BY m.created_at, m.id`,
  ]);

  const shared = {
    id: t.id,
    subject: t.subject,
    description: t.description,
    attachmentName: t.attachmentName,
    status: t.status,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    book: book && { id: book.id, title: book.title, isbn: book.isbn, status: book.status, coverUrl: book.coverUrl },
    messages,
  };
  if (!isAdmin) return shared; // authors never see triage, assignment or internal notes

  return {
    ...shared,
    book,
    author: { id: t.authorId, name: t.authorName, email: t.authorEmail },
    category: t.category,
    priority: t.priority,
    categorySource: t.categorySource,
    prioritySource: t.prioritySource,
    triageReason: t.triageReason,
    assignedTo: t.assignedTo,
    assigneeName: t.assigneeName,
  };
}

// ---------------- Writes ----------------

export async function createTicket(
  session: Session,
  input: { bookId: string | null; subject: string; description: string; attachmentName?: string | null },
) {
  const authorId = session.authorId!;
  if (input.bookId) {
    const book = await loadBook(input.bookId);
    if (!book || book.authorId !== authorId) {
      throw new ApiError(400, 'invalid_book', 'That book is not on your account.', [{ field: 'bookId', message: 'Unknown book' }]);
    }
  }
  const [row] = await sql`
    INSERT INTO tickets (author_id, book_id, subject, description, attachment_name)
    VALUES (${authorId}, ${input.bookId}, ${input.subject}, ${input.description}, ${input.attachmentName ?? null})
    RETURNING id, subject, status, book_id, created_at`;
  return row;
}

/**
 * Classifies a ticket and stores the result. Runs after the create request has already returned,
 * so a slow or failing model never blocks an author. Never overwrites a value an admin has set.
 */
export async function runTriage(ticketId: number) {
  const [t] = await sql`SELECT id, subject, description, book_id, category_source, priority_source FROM tickets WHERE id = ${ticketId}`;
  if (!t) return;
  const book = await loadBook(t.bookId);
  const result = await triageTicket({
    ticketId,
    subject: t.subject,
    description: t.description,
    bookFacts: book ? bookFacts(book).replaceAll('\n', '; ') : null,
  });
  await sql`
    UPDATE tickets SET
      category        = CASE WHEN category_source = 'admin' THEN category ELSE ${result.category} END,
      category_source = CASE WHEN category_source = 'admin' THEN category_source ELSE ${result.source} END,
      priority        = CASE WHEN priority_source = 'admin' THEN priority ELSE ${result.priority} END,
      priority_source = CASE WHEN priority_source = 'admin' THEN priority_source ELSE ${result.source} END,
      triage_reason   = ${result.reason},
      updated_at      = now()
    WHERE id = ${ticketId}`;
}

export async function updateTicket(
  id: number,
  patch: { status?: Status; category?: Category; priority?: Priority; assignedTo?: number | null },
) {
  const [exists] = await sql`SELECT id FROM tickets WHERE id = ${id}`;
  if (!exists) throw notFound('Ticket');
  if (patch.assignedTo != null) {
    const [admin] = await sql`SELECT id FROM users WHERE id = ${patch.assignedTo} AND role = 'admin'`;
    if (!admin) throw new ApiError(400, 'invalid_assignee', 'Tickets can only be assigned to admin users.');
  }
  await sql`
    UPDATE tickets SET
      status          = COALESCE(${patch.status ?? null}, status),
      category        = COALESCE(${patch.category ?? null}, category),
      category_source = CASE WHEN ${patch.category ?? null}::text IS NULL THEN category_source ELSE 'admin' END,
      priority        = COALESCE(${patch.priority ?? null}, priority),
      priority_source = CASE WHEN ${patch.priority ?? null}::text IS NULL THEN priority_source ELSE 'admin' END,
      assigned_to     = ${patch.assignedTo === undefined ? sql`assigned_to` : patch.assignedTo},
      updated_at      = now()
    WHERE id = ${id}`;
}

export async function addMessage(
  id: number,
  session: Session,
  input: { body: string; internal?: boolean; status?: Status },
) {
  const t = await loadTicket(id, session);

  if (session.role === 'author') {
    if (t.status === 'closed') {
      throw new ApiError(409, 'ticket_closed', 'This ticket is closed. Please raise a new ticket for a new issue.');
    }
    await sql.begin(async (tx) => {
      await tx`INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
               VALUES (${id}, ${session.userId}, 'author', ${input.body})`;
      // A follow-up on a resolved ticket means it isn't resolved: put it back in the queue.
      await tx`UPDATE tickets SET status = CASE WHEN status = 'resolved' THEN 'open' ELSE status END,
               updated_at = now() WHERE id = ${id}`;
    });
    return;
  }

  if (input.internal) {
    await sql.begin(async (tx) => {
      await tx`INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body, is_internal)
               VALUES (${id}, ${session.userId}, 'admin', ${input.body}, true)`;
      await tx`UPDATE tickets SET updated_at = now() WHERE id = ${id}`;
    });
    return;
  }

  // Public reply: defaults the ticket to In Progress, claims it if unassigned, and clears the used draft.
  const nextStatus = input.status ?? (t.status === 'open' ? 'in_progress' : t.status);
  await sql.begin(async (tx) => {
    await tx`INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
             VALUES (${id}, ${session.userId}, 'admin', ${input.body})`;
    await tx`UPDATE tickets SET status = ${nextStatus}, assigned_to = COALESCE(assigned_to, ${session.userId}),
             ai_draft = NULL, ai_draft_source = NULL, ai_draft_at = NULL, updated_at = now() WHERE id = ${id}`;
  });
}

const RECENT_MESSAGES_FOR_DRAFT = 4;

/**
 * Returns the cached draft if it is still current (no newer author message), otherwise generates one.
 * Caching means an admin re-opening a ticket, or two admins viewing it, does not trigger new model calls.
 */
export async function getDraft(id: number, session: Session, regenerate: boolean) {
  let t = await loadTicket(id, session);
  if (!t.category) {
    await runTriage(id); // category picks the knowledge-base slice, so make sure we have one
    t = await loadTicket(id, session);
  }

  const recent = await sql<{ senderRole: 'author' | 'admin'; body: string; createdAt: Date }[]>`
    SELECT sender_role, body, created_at FROM ticket_messages
    WHERE ticket_id = ${id} AND NOT is_internal
    ORDER BY created_at DESC, id DESC LIMIT ${RECENT_MESSAGES_FOR_DRAFT}`;
  const lastAuthorActivity = recent.find((m) => m.senderRole === 'author')?.createdAt ?? t.createdAt;
  const fresh = t.aiDraft && t.aiDraftAt && new Date(t.aiDraftAt) >= new Date(lastAuthorActivity);

  if (fresh && !regenerate) {
    return { text: t.aiDraft, source: t.aiDraftSource, generatedAt: t.aiDraftAt, cached: true };
  }

  const draft = await draftReply({
    ticketId: id,
    category: t.category,
    subject: t.subject,
    description: t.description,
    authorName: t.authorName,
    book: await loadBook(t.bookId),
    recentMessages: [...recent].reverse().map((m) => ({ from: m.senderRole, body: m.body })),
    agentName: session.name,
  });
  const [saved] = await sql`
    UPDATE tickets SET ai_draft = ${draft.text}, ai_draft_source = ${draft.source}, ai_draft_at = now()
    WHERE id = ${id} RETURNING ai_draft_at`;
  return { text: draft.text, source: draft.source, generatedAt: saved.aiDraftAt, cached: false };
}

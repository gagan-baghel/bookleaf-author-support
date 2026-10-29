/**
 * End-to-end check of the ticket lifecycle and access rules against a running server.
 *
 *   npm run test:smoke                       # http://localhost:3000
 *   BASE_URL=https://your-app.vercel.app npm run test:smoke
 *
 * Creates a couple of tickets as Priya Sharma (demo author), so run it against demo data only.
 */
import assert from 'node:assert/strict';
import { triageByRules } from '../src/lib/ai/triage-rules';
import { nextPayoutDeadline } from '../src/lib/domain';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

async function call(path: string, opts: { token?: string; method?: string; body?: unknown } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      ...(opts.token && { authorization: `Bearer ${opts.token}` }),
      ...(opts.body !== undefined && { 'content-type': 'application/json' }),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = res.status === 204 ? null : await res.json();
  return { status: res.status, json };
}

async function login(email: string, password: string) {
  const { status, json } = await call('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(status, 200, `login ${email}`);
  return json.token as string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function unitChecks() {
  // Keyword fallback triage
  assert.deepEqual(
    (({ category, priority }) => ({ category, priority }))(
      triageByRules('No royalty', "I haven't received any royalty for 6 months"),
    ),
    { category: 'royalty_payments', priority: 'critical' },
  );
  assert.equal(triageByRules('Wrong ISBN', 'Amazon shows a different ISBN than my copy').category, 'isbn_metadata');
  assert.equal(triageByRules('Can I update my author bio?', 'I want to change my bio').priority, 'low');
  assert.equal(triageByRules('Unavailable', 'My book shows Currently Unavailable on Amazon').category, 'distribution_availability');
  assert.equal(triageByRules('Blurry print', 'Images are blurry and pages misaligned').category, 'printing_quality');

  // Quarterly payout deadline = quarter end + 45 days
  assert.equal(nextPayoutDeadline(new Date('2026-10-28')).deadline.toISOString().slice(0, 10), '2026-11-14');
  assert.equal(nextPayoutDeadline(new Date('2026-11-15')).deadline.toISOString().slice(0, 10), '2027-02-14');
  assert.equal(nextPayoutDeadline(new Date('2027-01-05')).quarterLabel, 'Oct–Dec 2026');
  console.log('✓ unit checks');
}

async function apiChecks() {
  // Auth
  assert.equal((await call('/api/tickets')).status, 401, 'no session -> 401');
  assert.equal((await call('/api/auth/login', { method: 'POST', body: { email: 'priya.sharma@email.com', password: 'nope' } })).status, 401);
  const priya = await login('priya.sharma@email.com', 'author123');
  const ananya = await login('ananya.reddy@email.com', 'author123');
  const admin = await login('admin@bookleaf.com', 'admin123');

  // Authors only see their own books
  const books = (await call('/api/books', { token: priya })).json.books;
  assert.ok(books.length > 0 && books.every((b: { authorId: string }) => b.authorId === 'AUTH001'));

  // Validation
  const bad = await call('/api/tickets', { token: priya, method: 'POST', body: { bookId: null, subject: 'x', description: 'short' } });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error.code, 'validation_error');
  const otherBook = await call('/api/tickets', {
    token: priya, method: 'POST',
    body: { bookId: 'BK005', subject: 'Not my book', description: 'Trying to raise a ticket on a book that is not mine.' },
  });
  assert.equal(otherBook.status, 400, "can't file a ticket on someone else's book");

  // Create -> triaged in the background
  const created = await call('/api/tickets', {
    token: priya, method: 'POST',
    body: { bookId: 'BK001', subject: 'Royalty not received for two quarters', description: "I haven't received my royalty payment for the last two quarters. My dashboard shows ₹3,570 pending." },
  });
  assert.equal(created.status, 201);
  const id = created.json.ticket.id;

  let ticket;
  for (let i = 0; i < 30 && !ticket?.category; i++) {
    await sleep(500);
    ticket = (await call(`/api/tickets/${id}`, { token: admin })).json.ticket;
  }
  assert.ok(ticket.category, 'ticket was classified');
  assert.ok(['ai', 'rules'].includes(ticket.categorySource));
  console.log(`  triage: ${ticket.category} / ${ticket.priority} (${ticket.categorySource})`);

  // Role and ownership rules
  assert.equal((await call(`/api/tickets/${id}`, { token: ananya })).status, 404, "other author can't see it");
  assert.equal((await call(`/api/tickets/${id}`, { token: priya, method: 'PATCH', body: { status: 'closed' } })).status, 403);
  assert.equal((await call(`/api/tickets/${id}/draft`, { token: priya, method: 'POST', body: {} })).status, 403);
  assert.equal((await call(`/api/tickets/${id}/messages`, { token: priya, method: 'POST', body: { body: 'hi', internal: true } })).status, 400);
  assert.equal((await call('/api/stats', { token: priya })).status, 403);

  // Admin: override, draft (cached on second call), internal note, reply
  const overridden = await call(`/api/tickets/${id}`, { token: admin, method: 'PATCH', body: { priority: 'high' } });
  assert.equal(overridden.json.ticket.prioritySource, 'admin');
  assert.equal((await call(`/api/tickets/${id}`, { token: admin, method: 'PATCH', body: { status: 'nope' } })).status, 400);

  const draft = (await call(`/api/tickets/${id}/draft`, { token: admin, method: 'POST', body: {} })).json.draft;
  assert.ok(draft.text.length > 50 && ['ai', 'template'].includes(draft.source));
  const again = (await call(`/api/tickets/${id}/draft`, { token: admin, method: 'POST', body: {} })).json.draft;
  assert.equal(again.cached, true, 'second draft request is served from cache');
  console.log(`  draft (${draft.source}): ${draft.text.slice(0, 80).replaceAll('\n', ' ')}…`);

  await call(`/api/tickets/${id}/messages`, { token: admin, method: 'POST', body: { body: 'Finance confirms Q3 batch is delayed.', internal: true } });
  const replied = await call(`/api/tickets/${id}/messages`, { token: admin, method: 'POST', body: { body: draft.text, status: 'resolved' } });
  assert.equal(replied.status, 201);
  assert.equal(replied.json.ticket.status, 'resolved');
  assert.ok(replied.json.ticket.assignedTo, 'replying claims an unassigned ticket');

  // Author sees the reply but never the internal note
  const authorView = (await call(`/api/tickets/${id}`, { token: priya })).json.ticket;
  assert.equal(authorView.messages.length, 1);
  assert.equal(authorView.messages[0].senderRole, 'admin');
  assert.equal(authorView.category, undefined, 'triage fields are hidden from authors');

  // Follow-up reopens; closed tickets reject follow-ups
  const followUp = await call(`/api/tickets/${id}/messages`, { token: priya, method: 'POST', body: { body: 'Thanks, but my bank details are already linked.' } });
  assert.equal(followUp.json.ticket.status, 'open');
  await call(`/api/tickets/${id}`, { token: admin, method: 'PATCH', body: { status: 'closed' } });
  assert.equal((await call(`/api/tickets/${id}/messages`, { token: priya, method: 'POST', body: { body: 'One more thing' } })).status, 409);

  // Queue filters
  const queue = (await call('/api/tickets?status=unresolved&priority=critical', { token: admin })).json.tickets;
  assert.ok(queue.every((t: { priority: string; status: string }) => t.priority === 'critical' && t.status !== 'closed'));
  assert.equal((await call('/api/tickets?from=2026-13-01', { token: admin })).status, 400);
  console.log('✓ API checks');
}

unitChecks();
apiChecks().catch((err) => {
  console.error(err);
  process.exit(1);
});

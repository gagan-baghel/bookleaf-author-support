-- BookLeaf Author Support Portal: database schema (PostgreSQL)
-- Idempotent: safe to run on every deploy. `npm run db:reset` drops everything first.

-- Author profile data, imported as-is from bookleaf_sample_data.json.
CREATE TABLE IF NOT EXISTS authors (
  id          text PRIMARY KEY,                 -- e.g. AUTH001 (keeps the source system's id)
  name        text NOT NULL,
  email       text NOT NULL UNIQUE,
  phone       text,
  city        text,
  joined_date date
);

-- Login identities. Authors and admins share one table so auth has a single code path;
-- an author login is linked 1:1 to an author profile, an admin login to none.
CREATE TABLE IF NOT EXISTS users (
  id            serial PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  name          text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('author', 'admin')),
  author_id     text UNIQUE REFERENCES authors(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'author') = (author_id IS NOT NULL))
);

-- Money is stored in whole rupees (the source data has no paise).
-- Books still in production have no MRP / royalty rate yet, so those are nullable.
CREATE TABLE IF NOT EXISTS books (
  id                       text PRIMARY KEY,    -- e.g. BK001
  author_id                text NOT NULL REFERENCES authors(id),
  title                    text NOT NULL,
  isbn                     text,
  genre                    text,
  publication_date         date,
  status                   text NOT NULL,       -- "Published & Live" or "In Production - <stage>"
  mrp                      integer,
  author_royalty_per_copy  integer,
  total_copies_sold        integer NOT NULL DEFAULT 0,
  total_royalty_earned     integer NOT NULL DEFAULT 0,
  royalty_paid             integer NOT NULL DEFAULT 0,
  royalty_pending          integer NOT NULL DEFAULT 0,
  last_royalty_payout_date date,
  print_partner            text,
  available_on             text[] NOT NULL DEFAULT '{}',
  UNIQUE (id, author_id)                         -- target of the composite FK on tickets
);
CREATE INDEX IF NOT EXISTS books_author_idx ON books (author_id);
-- Cover image URL (null = the UI draws a typographic cover).
ALTER TABLE books ADD COLUMN IF NOT EXISTS cover_url text;

CREATE TABLE IF NOT EXISTS tickets (
  id              serial PRIMARY KEY,
  author_id       text NOT NULL REFERENCES authors(id),
  book_id         text,                          -- NULL = "General / Account level"
  subject         text NOT NULL,
  description     text NOT NULL,
  attachment_name text,                          -- file name only; upload storage is out of scope
  status          text NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  -- NULL category/priority = not classified yet (classification runs after the ticket is saved).
  category        text CHECK (category IN ('royalty_payments', 'isbn_metadata', 'printing_quality',
                                           'distribution_availability', 'book_status_production',
                                           'general_inquiry')),
  priority        text CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  -- Where each value came from: the model, the keyword fallback, or a human override.
  category_source text CHECK (category_source IN ('ai', 'rules', 'admin')),
  priority_source text CHECK (priority_source IN ('ai', 'rules', 'admin')),
  triage_reason   text,
  assigned_to     integer REFERENCES users(id),
  ai_draft        text,                          -- cached draft reply, so reopening a ticket costs nothing
  ai_draft_source text CHECK (ai_draft_source IN ('ai', 'template')),
  ai_draft_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  -- An author can only raise a ticket about their own book: enforced by the database, not just the API.
  FOREIGN KEY (book_id, author_id) REFERENCES books (id, author_id)
);
CREATE INDEX IF NOT EXISTS tickets_author_idx ON tickets (author_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS tickets_queue_idx ON tickets (status, priority, created_at);

-- Replies after the original query. Internal notes live here too, flagged and never sent to authors.
CREATE TABLE IF NOT EXISTS ticket_messages (
  id          serial PRIMARY KEY,
  ticket_id   integer NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  sender_id   integer NOT NULL REFERENCES users(id),
  sender_role text NOT NULL CHECK (sender_role IN ('author', 'admin')),
  body        text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT (is_internal AND sender_role = 'author'))
);
CREATE INDEX IF NOT EXISTS ticket_messages_ticket_idx ON ticket_messages (ticket_id, created_at);

-- One row per model call: lets the team see spend, latency and failure rate.
CREATE TABLE IF NOT EXISTS ai_calls (
  id            serial PRIMARY KEY,
  ticket_id     integer REFERENCES tickets(id) ON DELETE SET NULL,
  purpose       text NOT NULL CHECK (purpose IN ('classify', 'draft')),
  model         text NOT NULL,
  input_tokens  integer,
  output_tokens integer,
  latency_ms    integer NOT NULL,
  ok            boolean NOT NULL,
  error         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_calls_created_idx ON ai_calls (created_at);

/**
 * Creates the schema and seeds the provided dataset, demo logins and a few sample tickets.
 * Idempotent: re-running updates authors/books and leaves existing users and tickets alone.
 *
 *   npm run db:setup          # create tables + seed
 *   npm run db:reset          # drop everything first
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

try {
  process.loadEnvFile('.env.local');
} catch {
  // no .env.local (e.g. CI / Vercel): rely on the real environment
}

// Demo credentials, also listed in the README.
const DEMO_AUTHOR_PASSWORD = 'author123';
const DEMO_ADMINS = [
  { email: 'admin@bookleaf.com', name: 'Neha Verma', password: 'admin123' },
  { email: 'support@bookleaf.com', name: 'Rahul Iyer', password: 'admin123' },
];

// Illustrative cover photographs (Unsplash License) for the sample books, which ship without covers.
const SAMPLE_COVERS: Record<string, string> = {
  BK001: 'photo-1766056586808-987b0ab63cdd', BK002: 'photo-1613549026666-73c9c9083c62',
  BK003: 'photo-1646737874587-1312de2323f0', BK004: 'photo-1643756173714-5b492591768c',
  BK005: 'photo-1689946727963-be60e05fe278', BK006: 'photo-1683322499436-f4383dd59f5a',
  BK007: 'photo-1428592953211-077101b2021b', BK008: 'photo-1622824497447-b284a5493027',
  BK009: 'photo-1572025600482-08238b1ed5a3', BK010: 'photo-1553987053-54d48458c53d',
  BK011: 'photo-1694340309722-564b69c19c35', BK012: 'photo-1594199691187-bdce7e4e5025',
  BK013: 'photo-1759131762053-4ada61ccdbc8', BK014: 'photo-1787074236385-6b4dd0ef7447',
  BK015: 'photo-1518495973542-4542c06a5843', BK016: 'photo-1501618669935-18b6ecb13d6d',
  BK017: 'photo-1634066844026-40a34d6f36c0', BK018: 'photo-1536421469767-80559bb6f5e1',
};
const coverUrl = (bookId: string) => (SAMPLE_COVERS[bookId] ? `https://images.unsplash.com/${SAMPLE_COVERS[bookId]}` : null);

type SourceBook = {
  book_id: string; title: string; isbn: string | null; genre: string | null; publication_date: string | null;
  status: string; mrp: number | null; author_royalty_per_copy: number | null; total_copies_sold: number;
  total_royalty_earned: number; royalty_paid: number; royalty_pending: number;
  last_royalty_payout_date: string | null; print_partner: string | null; available_on: string[];
};
type SourceAuthor = {
  author_id: string; name: string; email: string; phone: string; city: string; joined_date: string; books: SourceBook[];
};

// A few realistic tickets so the admin queue isn't empty on first login. Ages are in hours.
const SAMPLE_TICKETS = [
  { email: 'ananya.reddy@email.com', book: 'BK005', ageH: 80, subject: 'No royalty received since my book was published',
    description: "My book Between Two Temples was published in July 2024 and I still haven't received a single royalty payment. My dashboard says ₹2,546 is pending. What is going on?" },
  { email: 'rohit.kapoor@email.com', book: 'BK004', ageH: 30, subject: 'Different ISBN on Amazon vs my printed copy',
    description: 'The ISBN shown on the Amazon India listing for Startup Sutra does not match the ISBN printed on the back cover of my author copies. Readers are asking if it is the same book.' },
  { email: 'priya.sharma@email.com', book: 'BK001', ageH: 6, subject: 'Whispers of the Ganges showing Currently Unavailable on Amazon',
    description: 'Since yesterday my book is showing as "Currently Unavailable" on Amazon India. I have a book reading event this weekend and people want to buy it online.' },
  { email: 'kavita.deshmukh@email.com', book: 'BK015', ageH: 20, subject: 'Book stuck in typesetting for 3 weeks',
    description: "It's been 3 weeks and my book is still showing as in typesetting. When will it be done? I was hoping to launch it before Diwali." },
  { email: 'meera.nair@email.com', book: null, ageH: 2, subject: 'Can I update my author bio?',
    description: 'I would like to update the author bio that appears on my book pages to mention my new award. How can I do that?' },
] as const;

async function main() {
  const { sql } = await import('../src/lib/db');
  const { hashPassword } = await import('../src/lib/auth');
  const { runTriage } = await import('../src/lib/tickets');

  if (process.argv.includes('--reset')) {
    await sql`DROP TABLE IF EXISTS ai_calls, ticket_messages, tickets, books, users, authors CASCADE`;
    console.log('Dropped existing tables');
  }
  await sql.unsafe(readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8'));
  console.log('Schema ready');

  const data = JSON.parse(readFileSync(path.join(process.cwd(), 'data/bookleaf_sample_data.json'), 'utf8')) as {
    authors: SourceAuthor[];
  };
  const authorHash = await hashPassword(DEMO_AUTHOR_PASSWORD);

  for (const a of data.authors) {
    const email = a.email.toLowerCase();
    await sql`
      INSERT INTO authors (id, name, email, phone, city, joined_date)
      VALUES (${a.author_id}, ${a.name}, ${email}, ${a.phone}, ${a.city}, ${a.joined_date})
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, phone = EXCLUDED.phone,
        city = EXCLUDED.city, joined_date = EXCLUDED.joined_date`;
    await sql`
      INSERT INTO users (email, name, password_hash, role, author_id)
      VALUES (${email}, ${a.name}, ${authorHash}, 'author', ${a.author_id})
      ON CONFLICT (email) DO NOTHING`;
    for (const b of a.books) {
      await sql`
        INSERT INTO books (id, author_id, title, isbn, genre, publication_date, status, mrp, author_royalty_per_copy,
          total_copies_sold, total_royalty_earned, royalty_paid, royalty_pending, last_royalty_payout_date,
          print_partner, available_on, cover_url)
        VALUES (${b.book_id}, ${a.author_id}, ${b.title}, ${b.isbn}, ${b.genre}, ${b.publication_date}, ${b.status},
          ${b.mrp}, ${b.author_royalty_per_copy}, ${b.total_copies_sold}, ${b.total_royalty_earned}, ${b.royalty_paid},
          ${b.royalty_pending}, ${b.last_royalty_payout_date}, ${b.print_partner}, ${b.available_on}, ${coverUrl(b.book_id)})
        ON CONFLICT (id) DO UPDATE SET author_id = EXCLUDED.author_id, title = EXCLUDED.title, isbn = EXCLUDED.isbn,
          genre = EXCLUDED.genre, publication_date = EXCLUDED.publication_date, status = EXCLUDED.status,
          mrp = EXCLUDED.mrp, author_royalty_per_copy = EXCLUDED.author_royalty_per_copy,
          total_copies_sold = EXCLUDED.total_copies_sold, total_royalty_earned = EXCLUDED.total_royalty_earned,
          royalty_paid = EXCLUDED.royalty_paid, royalty_pending = EXCLUDED.royalty_pending,
          last_royalty_payout_date = EXCLUDED.last_royalty_payout_date, print_partner = EXCLUDED.print_partner,
          available_on = EXCLUDED.available_on, cover_url = EXCLUDED.cover_url`;
    }
  }
  console.log(`Seeded ${data.authors.length} authors, ${data.authors.flatMap((a) => a.books).length} books`);

  for (const admin of DEMO_ADMINS) {
    await sql`
      INSERT INTO users (email, name, password_hash, role)
      VALUES (${admin.email}, ${admin.name}, ${await hashPassword(admin.password)}, 'admin')
      ON CONFLICT (email) DO NOTHING`;
  }
  console.log(`Admin logins: ${DEMO_ADMINS.map((a) => a.email).join(', ')}`);

  const [{ count }] = await sql`SELECT count(*)::int AS count FROM tickets`;
  if (count === 0) {
    for (const t of SAMPLE_TICKETS) {
      const [author] = await sql`SELECT id FROM authors WHERE email = ${t.email}`;
      if (!author) continue;
      const [row] = await sql`
        INSERT INTO tickets (author_id, book_id, subject, description, created_at, updated_at)
        VALUES (${author.id}, ${t.book}, ${t.subject}, ${t.description},
                now() - make_interval(hours => ${t.ageH}), now() - make_interval(hours => ${t.ageH}))
        RETURNING id`;
      await runTriage(row.id);
      if (process.env.LLM_API_KEY) await new Promise((r) => setTimeout(r, 2500)); // stay under free-tier per-minute limits
      await sql`UPDATE tickets SET updated_at = created_at WHERE id = ${row.id}`; // keep the seeded age
    }
    console.log(`Created ${SAMPLE_TICKETS.length} sample tickets`);
  }

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

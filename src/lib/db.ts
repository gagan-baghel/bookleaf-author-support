import postgres from 'postgres';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (see .env.example)');

// Reuse one pool across hot reloads in dev; serverless instances get their own small pool.
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL, {
    max: 5,
    idle_timeout: 20,
    onnotice: () => {}, // silence "table does not exist, skipping" etc.
    transform: postgres.camel, // snake_case columns -> camelCase fields
  });

if (process.env.NODE_ENV !== 'production') globalForDb.sql = sql;

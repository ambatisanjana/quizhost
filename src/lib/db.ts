import "server-only";

/**
 * Tiny SQL layer. Uses real Postgres when DATABASE_URL is set (production / Neon),
 * otherwise an embedded PGlite database in ./.pglite for zero-setup local dev.
 */
type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  api_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  time_limit_minutes INTEGER,
  pass_percent INTEGER,
  is_open BOOLEAN NOT NULL DEFAULT true,
  show_answers BOOLEAN NOT NULL DEFAULT true,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quizzes_user_idx ON quizzes(user_id);
CREATE TABLE IF NOT EXISTS attempts (
  id SERIAL PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  answers JSONB NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  duration_seconds INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_quiz_idx ON attempts(quiz_id);
`;

const g = globalThis as unknown as { __runner?: Promise<Runner> };

async function makeRunner(): Promise<Runner> {
  if (process.env.DATABASE_URL) {
    const postgres = (await import("postgres")).default;
    const client = postgres(process.env.DATABASE_URL, { ssl: "require", max: 5, prepare: false });
    await client.unsafe(SCHEMA);
    return async (text, params = []) =>
      (await client.unsafe(text, params as never[])) as unknown as Row[];
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite("./.pglite");
  await db.exec(SCHEMA);
  return async (text, params = []) => (await db.query<Row>(text, params)).rows;
}

export async function sql<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!g.__runner) g.__runner = makeRunner().catch((e) => { g.__runner = undefined; throw e; });
  const run = await g.__runner;
  return (await run(text, params)) as T[];
}

/** JSON params: postgres.js needs strings for jsonb when using unsafe(); PGlite is fine with strings too. */
export const json = (v: unknown) => JSON.stringify(v);

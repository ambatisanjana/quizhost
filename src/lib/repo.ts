import "server-only";
import { sql, json } from "./db";
import { grade, normaliseQuestions, rid, type Answer, type Quiz } from "./quiz";

export type QuizMeta = {
  title?: string;
  description?: string;
  time_limit_minutes?: number | null;
  pass_percent?: number | null;
  is_open?: boolean;
  show_answers?: boolean;
};

/** Some drivers return jsonb as a string (or older rows were stored as a JSON string scalar). Normalise. */
function parseJson<T>(v: unknown, fallback: T): T {
  let x = v;
  for (let i = 0; i < 2 && typeof x === "string"; i++) {
    try { x = JSON.parse(x); } catch { return fallback; }
  }
  return (x ?? fallback) as T;
}
function fixQuiz<T extends Quiz>(q: T): T {
  return { ...q, questions: parseJson(q.questions, []) };
}

export async function listQuizzes(userId: number) {
  const rows = await sql<Quiz & { attempt_count: number; avg_percent: number | null }>(
    `SELECT q.*, COUNT(a.id)::int AS attempt_count,
       ROUND(AVG(a.score * 100.0 / NULLIF(a.max_score,0)))::int AS avg_percent
     FROM quizzes q LEFT JOIN attempts a ON a.quiz_id = q.id
     WHERE q.user_id = $1 GROUP BY q.id ORDER BY q.updated_at DESC`,
    [userId],
  );
  return rows.map(fixQuiz);
}

export async function getQuiz(id: string) {
  const rows = await sql<Quiz>(`SELECT * FROM quizzes WHERE id = $1`, [id]);
  return rows[0] ? fixQuiz(rows[0]) : null;
}

export async function getOwnedQuiz(id: string, userId: number) {
  const q = await getQuiz(id);
  if (!q || q.user_id !== userId) return null;
  return q;
}

export async function createQuiz(userId: number, meta: QuizMeta & { title: string }, questions: unknown[]) {
  const qs = normaliseQuestions(questions);
  const id = rid(8);
  await sql(
    `INSERT INTO quizzes (id, user_id, title, description, time_limit_minutes, pass_percent, is_open, show_answers, questions)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb)`,
    [
      id, userId, meta.title, meta.description ?? "", meta.time_limit_minutes ?? null,
      meta.pass_percent ?? null, meta.is_open ?? true, meta.show_answers ?? true, json(qs),
    ],
  );
  return (await getQuiz(id))!;
}

export async function updateQuiz(id: string, userId: number, meta: QuizMeta, questions?: unknown[]) {
  const q = await getOwnedQuiz(id, userId);
  if (!q) throw new Error(`Quiz ${id} not found`);
  const qs = questions ? normaliseQuestions(questions) : q.questions;
  const m = { ...q, ...Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined)) };
  await sql(
    `UPDATE quizzes SET title=$2, description=$3, time_limit_minutes=$4, pass_percent=$5, is_open=$6,
       show_answers=$7, questions=$8::text::jsonb, updated_at=now() WHERE id=$1`,
    [id, m.title, m.description, m.time_limit_minutes, m.pass_percent, m.is_open, m.show_answers, json(qs)],
  );
  return (await getQuiz(id))!;
}

export async function deleteQuiz(id: string, userId: number) {
  await sql(`DELETE FROM quizzes WHERE id=$1 AND user_id=$2`, [id, userId]);
}

export type Attempt = {
  id: number; quiz_id: string; name: string; email: string; answers: Record<string, Answer>;
  score: number; max_score: number; duration_seconds: number | null; created_at: string;
};

export async function submitAttempt(
  quizId: string, name: string, email: string, answers: Record<string, Answer>, durationSeconds: number | null,
) {
  const q = await getQuiz(quizId);
  if (!q) throw new Error("Quiz not found");
  if (!q.is_open) throw new Error("This quiz is closed");
  const g = grade(q.questions, answers);
  const rows = await sql<{ id: number }>(
    `INSERT INTO attempts (quiz_id, name, email, answers, score, max_score, duration_seconds)
     VALUES ($1,$2,$3,$4::text::jsonb,$5,$6,$7) RETURNING id`,
    [quizId, name, email, json(answers), g.score, g.max, durationSeconds],
  );
  return { attemptId: rows[0].id, ...g, quiz: q };
}

export async function leaderboard(quizId: string, limit = 10) {
  return sql<{ name: string; score: number; max_score: number; duration_seconds: number | null }>(
    `SELECT name, score, max_score, duration_seconds FROM attempts WHERE quiz_id=$1
     ORDER BY score DESC, duration_seconds ASC NULLS LAST, created_at ASC LIMIT $2`,
    [quizId, limit],
  );
}

export async function quizResults(q: Quiz) {
  const attempts = (await sql<Attempt>(`SELECT * FROM attempts WHERE quiz_id=$1 ORDER BY created_at DESC`, [q.id]))
    .map((a) => ({ ...a, answers: parseJson<Record<string, Answer>>(a.answers, {}) }));
  const n = attempts.length;
  const graded = attempts.map((a) => ({ a, g: grade(q.questions, a.answers) }));
  const perQuestion = q.questions.map((qq, i) => {
    const correct = graded.filter((x) => x.g.perQuestion[qq.id]).length;
    return { number: i + 1, id: qq.id, prompt: qq.prompt, correct, attempts: n, percent_correct: n ? Math.round((correct * 100) / n) : null };
  });
  const pct = (a: Attempt) => (a.max_score ? Math.round((a.score * 100) / a.max_score) : 0);
  const avg = n ? Math.round(attempts.reduce((s, a) => s + pct(a), 0) / n) : null;
  const passed = q.pass_percent != null ? attempts.filter((a) => pct(a) >= q.pass_percent!).length : null;
  return {
    attempts: attempts.map((a) => ({ ...a, percent: pct(a), passed: q.pass_percent != null ? pct(a) >= q.pass_percent : null })),
    summary: { attempts: n, average_percent: avg, passed, pass_percent: q.pass_percent },
    perQuestion,
  };
}

import { z } from "zod";

export const QuestionInput = z.object({
  prompt: z.string().min(1).describe("The question text shown to the participant"),
  type: z
    .enum(["single", "multiple", "short"])
    .default("single")
    .describe("single = one correct option, multiple = select all that apply, short = typed answer"),
  options: z
    .array(z.string().min(1))
    .default([])
    .describe("Answer choices for single/multiple questions (2-8). Leave empty for short."),
  correct_indices: z
    .array(z.number().int().min(0))
    .default([])
    .describe("0-based indices into options that are correct (single/multiple)."),
  accepted_answers: z
    .array(z.string().min(1))
    .default([])
    .describe("For short questions: accepted answers, matched case-insensitively."),
  explanation: z.string().default("").describe("Shown after submission to explain the answer"),
  points: z.number().int().min(0).max(100).default(1),
});
export type QuestionInput = z.input<typeof QuestionInput>;

export type Question = z.output<typeof QuestionInput> & { id: string };

export type Quiz = {
  id: string;
  user_id: number;
  title: string;
  description: string;
  time_limit_minutes: number | null;
  pass_percent: number | null;
  is_open: boolean;
  show_answers: boolean;
  questions: Question[];
  created_at: string;
  updated_at: string;
};

export type Answer = number[] | string;

export function rid(n = 8) {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  for (const b of bytes) s += a[b % a.length];
  return s;
}

/** Validate and normalise questions; throws Error with a human/LLM-readable message. */
export function normaliseQuestions(input: unknown[]): Question[] {
  return input.map((raw0, i) => {
    const raw = { ...(raw0 as Record<string, unknown>) };
    if (Array.isArray(raw.accepted_answers))
      raw.accepted_answers = (raw.accepted_answers as unknown[]).map((x) => String(x).trim()).filter(Boolean);
    const n = i + 1;
    const parsed = QuestionInput.safeParse(raw);
    if (!parsed.success) {
      const iss = parsed.error.issues[0];
      throw new Error(`Question ${n}: ${iss.path.join(".") || "input"} — ${iss.message}`);
    }
    const q = parsed.data;
    if (!q.prompt.trim()) throw new Error(`Question ${n}: question text is empty`);
    if (q.type === "short") {
      if (q.accepted_answers.length === 0)
        throw new Error(`Question ${n}: short questions need at least one accepted_answers entry`);
      return { ...q, options: [], correct_indices: [], id: (raw as { id?: string }).id || rid(6) };
    }
    if (q.options.length < 2) throw new Error(`Question ${n}: needs at least 2 options`);
    if (q.correct_indices.length === 0) throw new Error(`Question ${n}: needs correct_indices`);
    const bad = q.correct_indices.find((c) => c >= q.options.length);
    if (bad !== undefined) throw new Error(`Question ${n}: correct index ${bad} is out of range`);
    if (q.type === "single" && q.correct_indices.length !== 1)
      throw new Error(`Question ${n}: single-choice must have exactly one correct index (use type "multiple")`);
    return {
      ...q,
      accepted_answers: [],
      correct_indices: [...new Set(q.correct_indices)].sort((a, b) => a - b),
      id: (raw as { id?: string }).id || rid(6),
    };
  });
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "");

export function isCorrect(q: Question, a: Answer | undefined): boolean {
  if (a === undefined || a === null) return false;
  if (q.type === "short") {
    if (typeof a !== "string") return false;
    return q.accepted_answers.some((x) => norm(x) === norm(a));
  }
  if (!Array.isArray(a)) return false;
  const given = [...new Set(a)].sort((x, y) => x - y);
  return given.length === q.correct_indices.length && given.every((v, i) => v === q.correct_indices[i]);
}

export function grade(questions: Question[], answers: Record<string, Answer>) {
  let score = 0;
  let max = 0;
  const perQuestion: Record<string, boolean> = {};
  for (const q of questions) {
    max += q.points;
    const ok = isCorrect(q, answers[q.id]);
    perQuestion[q.id] = ok;
    if (ok) score += q.points;
  }
  return { score, max, perQuestion };
}

/** Strip answers before sending a quiz to participants. */
export function publicQuestions(qs: Question[]) {
  return qs.map(({ id, prompt, type, options, points }) => ({ id, prompt, type, options, points }));
}
export type PublicQuestion = ReturnType<typeof publicQuestions>[number];

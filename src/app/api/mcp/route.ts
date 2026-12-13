import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { ensureDemoUser, userByApiKey, type User } from "@/lib/auth";
import { createQuiz, getOwnedQuiz, listQuizzes, quizResults, updateQuiz } from "@/lib/repo";
import { QuestionInput, type Quiz } from "@/lib/quiz";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MetaShape = {
  description: z.string().optional().describe("Short intro shown on the quiz start screen"),
  time_limit_minutes: z.number().int().min(1).max(600).nullable().optional().describe("Optional time limit"),
  pass_percent: z.number().int().min(0).max(100).nullable().optional().describe("Optional pass mark, e.g. 70"),
  is_open: z.boolean().optional().describe("Whether the quiz accepts submissions (default true)"),
  show_answers: z
    .boolean()
    .optional()
    .describe("Show correct answers + explanations to participants after they submit (default true)"),
};

function origin(req: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || "https";
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}

const text = (v: unknown) => ({ content: [{ type: "text" as const, text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }] });
const fail = (e: unknown) => ({ ...text(`Error: ${e instanceof Error ? e.message : String(e)}`), isError: true });

function summary(q: Quiz, base: string) {
  return {
    quiz_id: q.id,
    title: q.title,
    question_count: q.questions.length,
    is_open: q.is_open,
    share_link: `${base}/q/${q.id}`,
    edit_link: `${base}/dashboard/q/${q.id}`,
  };
}

function buildHandler(user: User, base: string) {
  return createMcpHandler(
    (server) => {
      server.registerTool(
        "create_quiz",
        {
          title: "Create quiz",
          description:
            "Create a hosted quiz/assessment in QuizHost. Returns a public share link participants can open to take it " +
            "(auto-graded) and an edit link for the owner. Write good questions, plausible distractors and short explanations.",
          inputSchema: z.object({
            title: z.string().min(1),
            ...MetaShape,
            questions: z.array(QuestionInput).min(1).max(100),
          }),
        },
        async ({ title, questions, ...meta }) => {
          try {
            const q = await createQuiz(user.id, { title, ...meta }, questions);
            return text({ ...summary(q, base), message: "Quiz created. Share the share_link with participants." });
          } catch (e) {
            return fail(e);
          }
        },
      );

      server.registerTool(
        "list_quizzes",
        {
          title: "List quizzes",
          description: "List the user's quizzes with attempt counts and average scores.",
          inputSchema: z.object({}),
        },
        async () => {
          const qs = await listQuizzes(user.id);
          return text(qs.map((q) => ({ ...summary(q, base), attempts: q.attempt_count, average_percent: q.avg_percent })));
        },
      );

      server.registerTool(
        "get_quiz",
        {
          title: "Get quiz",
          description: "Get a quiz with all questions (including answers and question ids).",
          inputSchema: z.object({ quiz_id: z.string() }),
        },
        async ({ quiz_id }) => {
          const q = await getOwnedQuiz(quiz_id, user.id);
          if (!q) return fail(`Quiz ${quiz_id} not found`);
          return text({ ...summary(q, base), ...q });
        },
      );

      server.registerTool(
        "update_quiz",
        {
          title: "Update quiz",
          description:
            "Update quiz settings and/or questions. If `questions` is given it REPLACES the full list " +
            "(call get_quiz first and keep each question's id to preserve results). Use add_questions to append.",
          inputSchema: z.object({
            quiz_id: z.string(),
            title: z.string().min(1).optional(),
            ...MetaShape,
            questions: z.array(QuestionInput.extend({ id: z.string().optional() })).min(1).max(100).optional(),
          }),
        },
        async ({ quiz_id, questions, ...meta }) => {
          try {
            const q = await updateQuiz(quiz_id, user.id, meta, questions);
            return text({ ...summary(q, base), message: "Quiz updated." });
          } catch (e) {
            return fail(e);
          }
        },
      );

      server.registerTool(
        "add_questions",
        {
          title: "Add questions",
          description: "Append new questions to an existing quiz.",
          inputSchema: z.object({ quiz_id: z.string(), questions: z.array(QuestionInput).min(1).max(100) }),
        },
        async ({ quiz_id, questions }) => {
          try {
            const existing = await getOwnedQuiz(quiz_id, user.id);
            if (!existing) return fail(`Quiz ${quiz_id} not found`);
            const q = await updateQuiz(quiz_id, user.id, {}, [...existing.questions, ...questions]);
            return text({ ...summary(q, base), message: `Added ${questions.length} question(s).` });
          } catch (e) {
            return fail(e);
          }
        },
      );

      server.registerTool(
        "get_results",
        {
          title: "Get results",
          description:
            "Get submissions for a quiz: per-participant scores, pass/fail and per-question % correct. " +
            "Use this to analyse which topics participants struggled with.",
          inputSchema: z.object({ quiz_id: z.string() }),
        },
        async ({ quiz_id }) => {
          const q = await getOwnedQuiz(quiz_id, user.id);
          if (!q) return fail(`Quiz ${quiz_id} not found`);
          const r = await quizResults(q);
          return text({
            quiz: summary(q, base),
            summary: r.summary,
            per_question: r.perQuestion,
            participants: r.attempts.map((a) => ({
              name: a.name, email: a.email, score: a.score, max_score: a.max_score, percent: a.percent,
              passed: a.passed, duration_seconds: a.duration_seconds, submitted_at: a.created_at,
            })),
          });
        },
      );
    },
    { serverInfo: { name: "quizhost", version: "1.0.0" } },
  );
}

async function handle(req: Request) {
  const url = new URL(req.url);
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const key = url.searchParams.get("key") || bearer || "";
  if (process.env.DEMO_API_KEY && key === process.env.DEMO_API_KEY) await ensureDemoUser();
  const user = await userByApiKey(key);
  if (!user) {
    return new Response(
      JSON.stringify({ error: "Missing or invalid API key. Copy your MCP URL from the QuizHost dashboard." }),
      { status: 401, headers: { "content-type": "application/json" } },
    );
  }
  return buildHandler(user, origin(req))(req);
}

export { handle as GET, handle as POST, handle as DELETE };

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Answer, PublicQuestion } from "@/lib/quiz";
import { submitQuizAction } from "@/app/actions";

type Props = {
  quiz: {
    id: string; title: string; description: string; time_limit_minutes: number | null;
    pass_percent: number | null; is_open: boolean; questions: PublicQuestion[];
  };
  leaderboard: { name: string; score: number; max_score: number; duration_seconds: number | null }[];
};
type Result = Extract<Awaited<ReturnType<typeof submitQuizAction>>, { ok: true }>;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function QuizTaker({ quiz, leaderboard }: Props) {
  const [stage, setStage] = useState<"intro" | "taking" | "done">("intro");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const startedAt = useRef<number>(0);
  const [now, setNow] = useState(0);
  const submitted = useRef(false);

  const limit = quiz.time_limit_minutes ? quiz.time_limit_minutes * 60 : null;
  const elapsed = stage === "taking" ? Math.floor((now - startedAt.current) / 1000) : 0;
  const remaining = limit != null ? Math.max(0, limit - elapsed) : null;

  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    start(async () => {
      const r = await submitQuizAction(quiz.id, name, email, answers, Math.floor((Date.now() - startedAt.current) / 1000));
      if (r.ok) { setResult(r); setStage("done"); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else { setError(r.error); submitted.current = false; }
    });
  };

  useEffect(() => {
    if (stage !== "taking") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [stage]);

  useEffect(() => {
    if (remaining === 0 && stage === "taking") submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, stage]);

  const answeredCount = quiz.questions.filter((q) => {
    const a = answers[q.id];
    return Array.isArray(a) ? a.length > 0 : typeof a === "string" && a.trim() !== "";
  }).length;

  if (stage === "intro") {
    return (
      <div className="space-y-6">
        <div className="card space-y-4">
          <h1 className="text-2xl font-bold">{quiz.title}</h1>
          {quiz.description && <p className="whitespace-pre-line text-slate-600">{quiz.description}</p>}
          <div className="flex flex-wrap gap-2 text-xs">
            <Chip>{quiz.questions.length} questions</Chip>
            {quiz.time_limit_minutes && <Chip>{quiz.time_limit_minutes} min limit</Chip>}
            {quiz.pass_percent != null && <Chip>Pass mark {quiz.pass_percent}%</Chip>}
          </div>
          {quiz.is_open ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return setError("Please enter your name");
                setError(null);
                startedAt.current = Date.now();
                setNow(Date.now());
                setStage("taking");
              }}
            >
              <input className="input" placeholder="Your name *" value={name} onChange={(e) => setName(e.target.value)} />
              <input className="input" type="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
              {error && <p className="text-sm text-rose-600">{error}</p>}
              <button className="btn w-full py-3 text-base">Start quiz</button>
            </form>
          ) : (
            <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">This quiz is closed and no longer accepting answers.</p>
          )}
        </div>
        <Leaderboard rows={leaderboard} />
      </div>
    );
  }

  if (stage === "done" && result) {
    const review = result.review ? new Map(result.review.map((r) => [r.id, r])) : null;
    return (
      <div className="space-y-6">
        <div className="card text-center">
          <p className="text-sm text-slate-500">{quiz.title}</p>
          <div className="my-3 text-6xl font-bold text-indigo-600">{result.percent}%</div>
          <p className="text-slate-600">You scored {result.score} / {result.max}</p>
          {result.passed != null && (
            <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold ${result.passed ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
              {result.passed ? "Passed" : "Not passed"}
            </p>
          )}
        </div>

        {review &&
          quiz.questions.map((q, i) => {
            const r = review.get(q.id)!;
            const a = answers[q.id];
            return (
              <div key={q.id} className={`card border-l-4 ${r.correct ? "border-l-emerald-500" : "border-l-rose-500"}`}>
                <p className="mb-2 font-medium">{i + 1}. {q.prompt}</p>
                {q.type === "short" ? (
                  <div className="text-sm">
                    <p>Your answer: <b>{typeof a === "string" && a ? a : "—"}</b></p>
                    {!r.correct && <p className="text-emerald-700">Accepted: {r.accepted_answers.join(", ")}</p>}
                  </div>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {q.options.map((o, oi) => {
                      const picked = Array.isArray(a) && a.includes(oi);
                      const right = r.correct_indices.includes(oi);
                      return (
                        <li key={oi} className={`rounded px-2 py-1 ${right ? "bg-emerald-50 text-emerald-800" : picked ? "bg-rose-50 text-rose-700" : ""}`}>
                          {right ? "✓" : picked ? "✗" : "·"} {o}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {r.explanation && <p className="mt-2 text-sm text-slate-500">{r.explanation}</p>}
              </div>
            );
          })}
        <Leaderboard rows={leaderboard} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur">
        <span className="truncate font-semibold">{quiz.title}</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-500">{answeredCount}/{quiz.questions.length}</span>
          {remaining != null && (
            <span className={`rounded-md px-2 py-0.5 font-mono font-semibold ${remaining < 60 ? "bg-rose-100 text-rose-700" : "bg-slate-200"}`}>
              {fmt(remaining)}
            </span>
          )}
        </div>
      </div>

      {quiz.questions.map((q, i) => (
        <div key={q.id} className="card">
          <p className="mb-3 font-medium">
            {i + 1}. {q.prompt}
            {q.type === "multiple" && <span className="ml-2 text-xs font-normal text-slate-400">(select all that apply)</span>}
          </p>
          {q.type === "short" ? (
            <input className="input" placeholder="Type your answer" value={(answers[q.id] as string) ?? ""}
              onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))} />
          ) : (
            <div className="space-y-2">
              {q.options.map((o, oi) => {
                const cur = (answers[q.id] as number[]) ?? [];
                const on = cur.includes(oi);
                return (
                  <button
                    type="button"
                    key={oi}
                    onClick={() =>
                      setAnswers((p) => ({
                        ...p,
                        [q.id]: q.type === "single" ? [oi] : on ? cur.filter((x) => x !== oi) : [...cur, oi],
                      }))
                    }
                    className={`block w-full rounded-lg border px-4 py-3 text-left text-sm transition ${on ? "border-indigo-500 bg-indigo-50 font-medium" : "border-slate-200 hover:bg-slate-50"}`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button className="btn w-full py-3 text-base" disabled={pending}
        onClick={() => {
          if (answeredCount < quiz.questions.length && !confirm(`You answered ${answeredCount} of ${quiz.questions.length}. Submit anyway?`)) return;
          submit();
        }}>
        {pending ? "Submitting…" : "Submit answers"}
      </button>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-700">{children}</span>;
}

function Leaderboard({ rows }: { rows: Props["leaderboard"] }) {
  if (!rows.length) return null;
  return (
    <div className="card">
      <h2 className="mb-3 font-semibold">Leaderboard</h2>
      <ol className="space-y-1 text-sm">
        {rows.map((r, i) => (
          <li key={i} className="flex justify-between">
            <span><b className="inline-block w-6 text-indigo-600">{i + 1}.</b>{r.name}</span>
            <span className="text-slate-500">
              {r.score}/{r.max_score}{r.duration_seconds != null && ` · ${fmt(r.duration_seconds)}`}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

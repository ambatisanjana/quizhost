"use client";

import { useEffect, useState, useTransition } from "react";
import type { Question, Quiz } from "@/lib/quiz";
import { deleteQuizAction, saveQuizAction } from "@/app/actions";

type Draft = Omit<Question, "id"> & { id?: string };

const blank = (): Draft => ({
  prompt: "", type: "single", options: ["", ""], correct_indices: [0], accepted_answers: [], explanation: "", points: 1,
});

function fromQuiz(q: Quiz) {
  return {
    title: q.title,
    description: q.description,
    time_limit_minutes: q.time_limit_minutes,
    pass_percent: q.pass_percent,
    is_open: q.is_open,
    show_answers: q.show_answers,
    questions: q.questions as Draft[],
  };
}

export function QuizEditor({ quiz }: { quiz: Quiz }) {
  const [s, setS] = useState(() => fromQuiz(quiz));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [seenVersion, setSeenVersion] = useState(String(quiz.updated_at));

  // If the quiz changes on the server (e.g. Claude edits it) and we have no local edits, pick it up live.
  useEffect(() => {
    if (String(quiz.updated_at) !== seenVersion && !dirty) {
      setS(fromQuiz(quiz));
      setSeenVersion(String(quiz.updated_at));
    }
  }, [quiz, seenVersion, dirty]);

  const update = (patch: Partial<typeof s>) => { setS((p) => ({ ...p, ...patch })); setDirty(true); setMsg(null); };
  const setQ = (i: number, patch: Partial<Draft>) =>
    update({ questions: s.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const move = (i: number, d: number) => {
    const qs = [...s.questions];
    const j = i + d;
    if (j < 0 || j >= qs.length) return;
    [qs[i], qs[j]] = [qs[j], qs[i]];
    update({ questions: qs });
  };

  const save = () =>
    start(async () => {
      const r = await saveQuizAction(quiz.id, s);
      if (r.ok) { setDirty(false); setMsg({ ok: true, text: "Saved — live on the share link." }); }
      else setMsg({ ok: false, text: r.error });
    });

  return (
    <div className="space-y-4">
      <div className="card space-y-4">
        <div>
          <label className="label">Title</label>
          <input className="input text-base font-semibold" value={s.title} onChange={(e) => update({ title: e.target.value })} />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea className="input" rows={2} value={s.description} onChange={(e) => update({ description: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div>
            <label className="label">Time limit (min)</label>
            <input className="input" type="number" min={1} placeholder="None" value={s.time_limit_minutes ?? ""}
              onChange={(e) => update({ time_limit_minutes: e.target.value ? Number(e.target.value) : null })} />
          </div>
          <div>
            <label className="label">Pass mark (%)</label>
            <input className="input" type="number" min={0} max={100} placeholder="None" value={s.pass_percent ?? ""}
              onChange={(e) => update({ pass_percent: e.target.value ? Number(e.target.value) : null })} />
          </div>
          <Toggle label="Accepting answers" checked={s.is_open} onChange={(v) => update({ is_open: v })} />
          <Toggle label="Show answers after" checked={s.show_answers} onChange={(v) => update({ show_answers: v })} />
        </div>
      </div>

      {s.questions.map((q, i) => (
        <div key={q.id ?? `new-${i}`} className="card space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-indigo-600">Question {i + 1}</span>
            <div className="flex items-center gap-1 text-sm">
              <select className="input w-auto py-1" value={q.type}
                onChange={(e) => {
                  const type = e.target.value as Draft["type"];
                  setQ(i, {
                    type,
                    correct_indices: type === "single" ? q.correct_indices.slice(0, 1) : q.correct_indices,
                    options: type === "short" ? q.options : q.options.length ? q.options : ["", ""],
                  });
                }}>
                <option value="single">Single choice</option>
                <option value="multiple">Multiple choice</option>
                <option value="short">Short answer</option>
              </select>
              <input className="input w-16 py-1" type="number" min={0} title="Points" value={q.points}
                onChange={(e) => setQ(i, { points: Number(e.target.value) })} />
              <span className="text-xs text-slate-400">pts</span>
              <button className="btn-ghost px-2 py-1" onClick={() => move(i, -1)} title="Move up">↑</button>
              <button className="btn-ghost px-2 py-1" onClick={() => move(i, 1)} title="Move down">↓</button>
              <button className="btn-ghost px-2 py-1 text-rose-600" title="Delete"
                onClick={() => update({ questions: s.questions.filter((_, j) => j !== i) })}>✕</button>
            </div>
          </div>
          <textarea className="input" rows={2} placeholder="Question" value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} />

          {q.type === "short" ? (
            <div>
              <label className="label">Accepted answers (one per line, case-insensitive)</label>
              <textarea className="input font-mono" rows={2} value={q.accepted_answers.join("\n")}
                onChange={(e) => setQ(i, { accepted_answers: e.target.value.split("\n") })} />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="label">Options — tick the correct {q.type === "single" ? "one" : "ones"}</label>
              {q.options.map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <input
                    type={q.type === "single" ? "radio" : "checkbox"}
                    className="h-4 w-4 accent-emerald-600"
                    checked={q.correct_indices.includes(oi)}
                    onChange={(e) =>
                      setQ(i, {
                        correct_indices: q.type === "single"
                          ? [oi]
                          : e.target.checked ? [...q.correct_indices, oi] : q.correct_indices.filter((c) => c !== oi),
                      })
                    }
                  />
                  <input className="input" value={opt}
                    onChange={(e) => setQ(i, { options: q.options.map((o, k) => (k === oi ? e.target.value : o)) })} />
                  <button className="btn-ghost px-2 py-1" disabled={q.options.length <= 2}
                    onClick={() =>
                      setQ(i, {
                        options: q.options.filter((_, k) => k !== oi),
                        correct_indices: q.correct_indices.filter((c) => c !== oi).map((c) => (c > oi ? c - 1 : c)),
                      })
                    }>✕</button>
                </div>
              ))}
              {q.options.length < 8 && (
                <button className="text-sm text-indigo-600" onClick={() => setQ(i, { options: [...q.options, ""] })}>+ Add option</button>
              )}
            </div>
          )}
          <div>
            <label className="label">Explanation (shown after submit)</label>
            <input className="input" value={q.explanation} onChange={(e) => setQ(i, { explanation: e.target.value })} />
          </div>
        </div>
      ))}

      <button className="btn-ghost w-full border-dashed" onClick={() => update({ questions: [...s.questions, blank()] })}>
        + Add question
      </button>

      <div className="sticky bottom-0 -mx-1 flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/95 px-1 py-3 backdrop-blur">
        <button className="text-sm text-rose-600 hover:underline"
          onClick={() => { if (confirm("Delete this quiz and all its results?")) start(() => deleteQuizAction(quiz.id)); }}>
          Delete quiz
        </button>
        <div className="flex items-center gap-3">
          {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-600"}`}>{msg.text}</span>}
          {dirty && !msg && <span className="text-sm text-amber-600">Unsaved changes</span>}
          <button className="btn" onClick={save} disabled={pending || !dirty}>{pending ? "Saving…" : "Save changes"}</button>
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer flex-col">
      <span className="label">{label}</span>
      <span className="flex h-[38px] items-center">
        <input type="checkbox" className="h-5 w-5 accent-indigo-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      </span>
    </label>
  );
}

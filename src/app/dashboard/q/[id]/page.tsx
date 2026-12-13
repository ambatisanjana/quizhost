import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getOwnedQuiz, quizResults } from "@/lib/repo";
import { appOrigin } from "@/lib/origin";
import { CopyField } from "@/components/CopyField";
import { QuizEditor } from "@/components/QuizEditor";
import { AutoRefresh } from "@/components/AutoRefresh";

export const dynamic = "force-dynamic";

export default async function QuizAdmin({ params }: PageProps<"/dashboard/q/[id]">) {
  const { id } = await params;
  const u = await requireUser();
  const q = await getOwnedQuiz(id, u.id);
  if (!q) notFound();
  const [r, base] = await Promise.all([quizResults(q), appOrigin()]);
  const share = `${base}/q/${q.id}`;

  return (
    <div className="space-y-8">
      <AutoRefresh seconds={10} />
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">← All quizzes</Link>
        <Link href={`/q/${q.id}`} target="_blank" className="btn-ghost">Open public page ↗</Link>
      </div>

      <section className="card">
        <label className="label">Share link</label>
        <CopyField value={share} />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <QuizEditor quiz={q} />

        <aside className="space-y-4">
          <div className="card">
            <h2 className="mb-3 font-semibold">Results</h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Attempts" value={r.summary.attempts} />
              <Stat label="Avg" value={r.summary.average_percent != null ? `${r.summary.average_percent}%` : "–"} />
              <Stat label="Passed" value={r.summary.passed ?? "–"} />
            </div>
          </div>

          <div className="card">
            <h3 className="mb-3 text-sm font-semibold">Per question</h3>
            <ul className="space-y-2">
              {r.perQuestion.map((p) => (
                <li key={p.id} className="text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="truncate">Q{p.number}. {p.prompt}</span>
                    <span className="shrink-0 font-medium">{p.percent_correct ?? "–"}{p.percent_correct != null && "%"}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded bg-slate-100">
                    <div
                      className={`h-1.5 rounded ${(p.percent_correct ?? 0) < 50 ? "bg-rose-500" : "bg-emerald-500"}`}
                      style={{ width: `${p.percent_correct ?? 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3 className="mb-3 text-sm font-semibold">Participants</h3>
            {r.attempts.length === 0 ? (
              <p className="text-sm text-slate-500">No submissions yet. Share the link!</p>
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {r.attempts.map((a) => (
                    <tr key={a.id} className="border-t border-slate-100">
                      <td className="py-1.5">
                        <div className="font-medium">{a.name}</div>
                        {a.email && <div className="text-xs text-slate-400">{a.email}</div>}
                      </td>
                      <td className="text-right">
                        {a.score}/{a.max_score}{" "}
                        <span className={a.passed === false ? "text-rose-600" : a.passed ? "text-emerald-600" : "text-slate-400"}>
                          ({a.percent}%)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-slate-50 p-2">
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

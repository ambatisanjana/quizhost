import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listQuizzes } from "@/lib/repo";
import { appOrigin } from "@/lib/origin";
import { CopyField } from "@/components/CopyField";
import { newBlankQuizAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const u = await requireUser();
  const [quizzes, base] = await Promise.all([listQuizzes(u.id), appOrigin()]);
  const mcpUrl = `${base}/api/mcp?key=${u.api_key}`;

  return (
    <div className="space-y-8">
      <section className="card border-indigo-200 bg-indigo-50/40">
        <h2 className="mb-1 font-semibold">Connect Claude</h2>
        <p className="mb-3 text-sm text-slate-600">
          In Claude: <b>Settings → Connectors → Add custom connector</b>, paste this URL, then ask
          “Create a quiz about …”. Keep it private — it acts as your password.
        </p>
        <CopyField value={mcpUrl} secret />
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Your quizzes</h1>
          <form action={newBlankQuizAction}><button className="btn-ghost">+ Blank quiz</button></form>
        </div>
        {quizzes.length === 0 ? (
          <div className="card text-center text-slate-500">
            No quizzes yet. Connect Claude above and ask it to create one — it will show up here.
          </div>
        ) : (
          <div className="grid gap-3">
            {quizzes.map((q) => (
              <Link key={q.id} href={`/dashboard/q/${q.id}`} className="card flex items-center justify-between hover:border-indigo-300">
                <div>
                  <div className="font-semibold">{q.title}</div>
                  <div className="text-sm text-slate-500">
                    {q.questions.length} questions · updated {new Date(q.updated_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-6 text-right text-sm">
                  <div><div className="text-lg font-semibold">{q.attempt_count}</div><div className="text-slate-500">attempts</div></div>
                  <div><div className="text-lg font-semibold">{q.avg_percent ?? "–"}{q.avg_percent != null && "%"}</div><div className="text-slate-500">avg score</div></div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${q.is_open ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                    {q.is_open ? "Open" : "Closed"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

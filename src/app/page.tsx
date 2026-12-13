import Link from "next/link";
import { currentUser } from "@/lib/auth";

export default async function Home() {
  const u = await currentUser();
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <nav className="mb-16 flex items-center justify-between">
        <div className="text-xl font-bold">
          Quiz<span className="text-indigo-600">Host</span>
        </div>
        <div className="flex gap-2">
          {u ? (
            <Link className="btn" href="/dashboard">Dashboard</Link>
          ) : (
            <>
              <Link className="btn-ghost" href="/login">Log in</Link>
              <Link className="btn" href="/signup">Sign up free</Link>
            </>
          )}
        </div>
      </nav>

      <section className="mb-16 text-center">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-indigo-600">Works inside Claude</p>
        <h1 className="mx-auto max-w-3xl text-5xl font-bold leading-tight">
          Claude writes the quiz.<br />QuizHost runs it.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Ask Claude for a quiz on any topic or document. It lands in QuizHost as a shareable link —
          participants take it on any device, it&apos;s auto-graded, and you get a live results dashboard.
          No AI bills: your own Claude plan does the thinking.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link className="btn px-6 py-3 text-base" href={u ? "/dashboard" : "/signup"}>Get your MCP link</Link>
          <Link className="btn-ghost px-6 py-3 text-base" href="/login">Try the demo account</Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["1. Ask Claude", "“Make a 10-question onboarding quiz from this security policy PDF, pass mark 80%.”"],
          ["2. Review & edit", "The quiz appears in your dashboard. Fix a question, change the time limit, then share the link."],
          ["3. Collect results", "People take it on their phone. Scores, pass/fail and the hardest questions — live."],
        ].map(([t, d]) => (
          <div key={t} className="card">
            <h3 className="mb-2 font-semibold">{t}</h3>
            <p className="text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </section>

      <p className="mt-16 text-center text-xs text-slate-400">
        QuizHost contains no AI. Claude connects via MCP and does the writing on your own plan.
      </p>
    </main>
  );
}

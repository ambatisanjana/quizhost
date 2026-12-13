import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getQuiz, leaderboard } from "@/lib/repo";
import { publicQuestions } from "@/lib/quiz";
import { QuizTaker } from "@/components/QuizTaker";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/q/[id]">): Promise<Metadata> {
  const q = await getQuiz((await params).id);
  return { title: q ? `${q.title} · QuizHost` : "Quiz not found" };
}

export default async function TakeQuiz({ params }: PageProps<"/q/[id]">) {
  const { id } = await params;
  const q = await getQuiz(id);
  if (!q) notFound();
  const board = await leaderboard(id);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <QuizTaker
        quiz={{
          id: q.id,
          title: q.title,
          description: q.description,
          time_limit_minutes: q.time_limit_minutes,
          pass_percent: q.pass_percent,
          is_open: q.is_open,
          questions: publicQuestions(q.questions),
        }}
        leaderboard={board}
      />
      <p className="mt-10 text-center text-xs text-slate-400">
        Powered by <a href="/" className="font-semibold text-slate-500">QuizHost</a>
      </p>
    </main>
  );
}

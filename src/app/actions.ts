"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createUser, endSession, ensureDemoUser, requireUser, startSession, verifyLogin, DEMO_EMAIL,
} from "@/lib/auth";
import { deleteQuiz, submitAttempt, updateQuiz, createQuiz } from "@/lib/repo";
import type { Answer } from "@/lib/quiz";

export async function loginAction(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "");
  if (email.toLowerCase().trim() === DEMO_EMAIL) await ensureDemoUser();
  const u = await verifyLogin(email, String(fd.get("password") || ""));
  if (!u) return { error: "Invalid email or password" };
  await startSession(u.id);
  redirect("/dashboard");
}

export async function signupAction(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "").trim();
  const password = String(fd.get("password") || "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email" };
  if (password.length < 6) return { error: "Password must be at least 6 characters" };
  const u = await createUser(email, password);
  if (!u) return { error: "That email is already registered" };
  await startSession(u.id);
  redirect("/dashboard");
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}

export type SaveQuizPayload = {
  title: string;
  description: string;
  time_limit_minutes: number | null;
  pass_percent: number | null;
  is_open: boolean;
  show_answers: boolean;
  questions: unknown[];
};

export async function saveQuizAction(id: string, payload: SaveQuizPayload) {
  const u = await requireUser();
  try {
    const { questions, ...meta } = payload;
    await updateQuiz(id, u.id, meta, questions);
    revalidatePath(`/dashboard/q/${id}`);
    revalidatePath(`/q/${id}`);
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function newBlankQuizAction() {
  const u = await requireUser();
  const q = await createQuiz(u.id, { title: "Untitled quiz" }, [
    { prompt: "Your first question", type: "single", options: ["Option A", "Option B"], correct_indices: [0] },
  ]);
  redirect(`/dashboard/q/${q.id}`);
}

export async function deleteQuizAction(id: string) {
  const u = await requireUser();
  await deleteQuiz(id, u.id);
  redirect("/dashboard");
}

export async function submitQuizAction(
  quizId: string, name: string, email: string, answers: Record<string, Answer>, durationSeconds: number | null,
) {
  if (!name.trim()) return { ok: false as const, error: "Please enter your name" };
  try {
    const r = await submitAttempt(quizId, name.trim().slice(0, 80), email.trim().slice(0, 120), answers, durationSeconds);
    const q = r.quiz;
    const percent = r.max ? Math.round((r.score * 100) / r.max) : 0;
    revalidatePath(`/q/${quizId}`);
    return {
      ok: true as const,
      score: r.score,
      max: r.max,
      percent,
      passed: q.pass_percent != null ? percent >= q.pass_percent : null,
      review: q.show_answers
        ? q.questions.map((qq) => ({
            id: qq.id,
            correct: r.perQuestion[qq.id],
            correct_indices: qq.correct_indices,
            accepted_answers: qq.accepted_answers,
            explanation: qq.explanation,
          }))
        : null,
    };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

"use client";

import Link from "next/link";
import { useActionState } from "react";

type Action = (prev: unknown, fd: FormData) => Promise<{ error: string } | undefined>;

export function AuthForm({ mode, action, demo }: { mode: "login" | "signup"; action: Action; demo?: { email: string; password: string } }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <form action={formAction} className="card w-full max-w-sm space-y-4">
        <Link href="/" className="block text-xl font-bold">Quiz<span className="text-indigo-600">Host</span></Link>
        <h1 className="text-lg font-semibold">{mode === "login" ? "Log in" : "Create your account"}</h1>
        <div>
          <label className="label">Email</label>
          <input className="input" name="email" type="email" required defaultValue={demo?.email} />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" name="password" type="password" required defaultValue={demo?.password} />
        </div>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>{pending ? "…" : mode === "login" ? "Log in" : "Sign up"}</button>
        {demo && (
          <p className="rounded-lg bg-indigo-50 p-3 text-xs text-indigo-800">
            Demo account: <b>{demo.email}</b> / <b>{demo.password}</b> (pre-filled)
          </p>
        )}
        <p className="text-center text-sm text-slate-500">
          {mode === "login" ? (
            <>No account? <Link className="text-indigo-600" href="/signup">Sign up</Link></>
          ) : (
            <>Have an account? <Link className="text-indigo-600" href="/login">Log in</Link></>
          )}
        </p>
      </form>
    </main>
  );
}

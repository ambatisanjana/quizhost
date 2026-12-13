import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const u = await requireUser();
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-3">
          <Link href="/dashboard" className="text-lg font-bold">Quiz<span className="text-indigo-600">Host</span></Link>
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span>{u.email}</span>
            <form action={logoutAction}><button className="btn-ghost py-1">Log out</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}

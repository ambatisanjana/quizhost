import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { sql } from "./db";

export type User = { id: number; email: string; api_key: string };

const COOKIE = "qh_session";
const secret = () => process.env.SESSION_SECRET || "dev-secret-change-me";
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export const DEMO_EMAIL = "demo@quizhost.app";
export const DEMO_PASSWORD = "demo1234";

export async function ensureDemoUser() {
  const rows = await sql(`SELECT id FROM users WHERE email=$1`, [DEMO_EMAIL]);
  if (rows.length) return;
  await sql(`INSERT INTO users (email, password_hash, api_key) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [
    DEMO_EMAIL, await bcrypt.hash(DEMO_PASSWORD, 10), process.env.DEMO_API_KEY || newApiKey(),
  ]);
}

export const newApiKey = () => "qh_" + randomBytes(18).toString("base64url");

export async function createUser(email: string, password: string) {
  const rows = await sql<User>(
    `INSERT INTO users (email, password_hash, api_key) VALUES ($1,$2,$3)
     ON CONFLICT (email) DO NOTHING RETURNING id, email, api_key`,
    [email.toLowerCase().trim(), await bcrypt.hash(password, 10), newApiKey()],
  );
  return rows[0] ?? null;
}

export async function verifyLogin(email: string, password: string) {
  const rows = await sql<User & { password_hash: string }>(
    `SELECT id, email, api_key, password_hash FROM users WHERE email=$1`, [email.toLowerCase().trim()],
  );
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return null;
  return { id: u.id, email: u.email, api_key: u.api_key };
}

export async function userByApiKey(key: string) {
  if (!key) return null;
  const rows = await sql<User>(`SELECT id, email, api_key FROM users WHERE api_key=$1`, [key]);
  return rows[0] ?? null;
}

export async function startSession(userId: number) {
  const v = String(userId);
  (await cookies()).set(COOKIE, `${v}.${sign(v)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [v, sig] = raw.split(".");
  const expected = sign(v);
  if (!sig || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const rows = await sql<User>(`SELECT id, email, api_key FROM users WHERE id=$1`, [Number(v)]);
  return rows[0] ?? null;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { loginAttempts, sessions, users } from "@/db/schema";
import { verifyPassword } from "./password";

export type Role = "admin" | "guru" | "siswa";
const COOKIE = "picksu3_sesi";
const HOURS = 12;
const MAX_FAILURES = 10;
const LOCK_MINUTES = 10;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export const homeOf = (role: Role) => `/${role}`;

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({
      id: users.id,
      role: users.role,
      name: users.name,
      username: users.username,
      classId: users.classId,
      mustChangePassword: users.mustChangePassword,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(eq(sessions.tokenHash, hash(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)),
    );
  return row ?? null;
});

/** Dipanggil di setiap halaman dan aksi, bukan hanya di layout: layout tidak menjaga aksi server. */
export async function requireRole(role: Role) {
  const user = await getUser();
  if (!user) redirect("/masuk");
  if (user.mustChangePassword) redirect("/akun");
  if (user.role !== role) redirect(homeOf(user.role));
  return user;
}

/** Versi untuk route API: null berarti tolak. */
export async function apiUser(...roles: Role[]) {
  const user = await getUser();
  return user && !user.mustChangePassword && roles.includes(user.role) ? user : null;
}

export async function startSession(userId: number) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + HOURS * 3_600_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hash(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !(await isLocalhost()),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

const isLocalhost = async () => /^(localhost|127\.0\.0\.1)(:|$)/.test((await headers()).get("host") ?? "");

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(sessions).where(eq(sessions.tokenHash, hash(token)));
  jar.delete(COOKIE);
}

/** Cek username dan password. Pesan gagalnya sama untuk semua sebab, supaya username tidak bisa ditebak. */
export async function login(username: string, password: string): Promise<{ role: Role } | { error: string }> {
  const db = await getDb();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "lokal";
  const key = hash(`${username.toLowerCase()}|${ip}`);
  const now = new Date();
  const [attempt] = await db.select().from(loginAttempts).where(eq(loginAttempts.key, key));
  if (attempt && attempt.resetAt > now && attempt.failures >= MAX_FAILURES)
    return {
      error: `Terlalu banyak percobaan. Coba lagi ${LOCK_MINUTES} menit lagi, atau minta admin mereset password.`,
    };

  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.username, username.toLowerCase()), eq(users.active, true)));
  const dummy = "AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  const valid = await verifyPassword(password, user?.passwordHash ?? dummy);
  if (!user || !valid) {
    const resetAt = new Date(now.getTime() + LOCK_MINUTES * 60_000);
    await db
      .insert(loginAttempts)
      .values({ key, failures: 1, resetAt })
      .onConflictDoUpdate({
        target: loginAttempts.key,
        set: {
          failures: sql`case when ${loginAttempts.resetAt} < now() then 1 else ${loginAttempts.failures} + 1 end`,
          resetAt,
        },
      });
    return { error: "Username atau password salah." };
  }
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key));
  await startSession(user.id);
  return { role: user.role };
}

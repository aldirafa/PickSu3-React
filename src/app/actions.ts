"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { getDb } from "@/db";
import { classes, selections, sessions, users } from "@/db/schema";
import { endSession, getUser, homeOf, login, type Role, startSession } from "@/lib/auth";
import { isDemoSite } from "@/lib/demo";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  const result = await login(String(form.get("username") ?? "").trim(), String(form.get("password") ?? ""));
  if ("error" in result) return { ok: false, message: result.error };
  redirect(homeOf(result.role));
}

/** Masuk tanpa password, hanya di situs demo. Tiap pengunjung mendapat siswa yang berbeda. */
export async function demoLogin(form: FormData) {
  if (!isDemoSite()) redirect("/masuk");
  const role = String(form.get("role")) as Role;
  if (!["admin", "guru", "siswa"].includes(role)) redirect("/");
  const db = await getDb();
  const base = db
    .select({ id: users.id })
    .from(users)
    .leftJoin(classes, eq(classes.id, users.classId))
    .leftJoin(selections, eq(selections.studentId, users.id));
  const active = and(eq(users.role, role), eq(users.active, true));
  const fresh = role === "siswa" ? and(active, isNull(selections.studentId), eq(classes.grade, "X")) : active;
  const [user] = await base.where(fresh).orderBy(sql`random()`).limit(1);
  const [fallback] = user ? [user] : await db.select({ id: users.id }).from(users).where(active).limit(1);
  if (!fallback) redirect("/");
  await endSession();
  await startSession(fallback.id);
  redirect(homeOf(role));
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}

export async function changePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) redirect("/masuk");
  const [current, next, repeat] = ["current", "next", "repeat"].map((k) => String(form.get(k) ?? ""));
  if (!current || !next || next.length < 8)
    return { ok: false, message: "Password baru minimal 8 karakter." };
  if (next.length > 200) return { ok: false, message: "Password baru terlalu panjang." };
  if (next !== repeat) return { ok: false, message: "Password baru dan ulangannya belum sama." };
  if (next === current) return { ok: false, message: "Password baru harus berbeda dari yang lama." };
  const db = await getDb();
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(current, row.hash)))
    return { ok: false, message: "Password lama salah." };
  const passwordHash = await hashPassword(next);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, mustChangePassword: false }).where(eq(users.id, user.id));
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
  });
  await startSession(user.id);
  redirect(homeOf(user.role));
}

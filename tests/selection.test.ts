import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { type Db, openPglite, openPostgres } from "@/db";
import * as t from "@/db/schema";
import { DEMO_PASSWORD, seedDemo } from "@/db/seed-demo";
import { verifyPassword } from "@/lib/password";
import { arrange, findConflicts } from "@/lib/schedule";
import { saveSelection } from "@/lib/selection";

// TEST_DATABASE_URL memakai Postgres sungguhan, supaya rebutan kursi benar-benar paralel.
const url = process.env.TEST_DATABASE_URL;
let db: Db;
let close: () => Promise<unknown>;
let student: number;
let pool: (typeof t.sections.$inferSelect)[];

beforeAll(async () => {
  ({ db, close } = url ? await openPostgres(url, 10) : await openPglite());
  if (url) await migrate(db, { migrationsFolder: "drizzle" });
});
afterAll(() => close());
beforeEach(async () => {
  await seedDemo(db);
  student = (await db.select().from(t.users).where(eq(t.users.username, "siswa")))[0]?.id as number;
  pool = await db.select().from(t.sections).where(eq(t.sections.grade, "XI")).orderBy(t.sections.id);
});

const save = (sectionIds: number[], extra: Partial<Parameters<typeof saveSelection>[1]> = {}) =>
  saveSelection(db, { studentId: student, sectionIds, requestId: crypto.randomUUID(), ...extra });
const held = async (id = student) =>
  (await db.select().from(t.enrollments).where(eq(t.enrollments.studentId, id)))
    .map((e) => e.sectionId)
    .sort((a, b) => a - b);
const seats = async (id: number) =>
  (await db.select().from(t.sections).where(eq(t.sections.id, id)))[0]?.enrolled;
const combos = () => {
  const ids = [...new Set(pool.map((s) => s.subjectId))];
  const result = [];
  for (let i = 0; i < ids.length; i++) {
    const picked = [0, 1, 2, 3].map((n) => ids[(i + n * 2) % ids.length] as number);
    result.push(...arrange(picked, pool, { limit: 3 }));
  }
  return result.map((c) => c.map((s) => s.id).sort((a, b) => a - b));
};

describe("saveSelection", () => {
  test("menyimpan, mengganti, dan mengembalikan kursi lama", async () => {
    const [a, b] = [combos()[0], combos().at(-1)] as [number[], number[]];
    const before = await seats(a[0] as number);
    expect(await save(a)).toEqual({ ok: true, repeated: false });
    expect(await held()).toEqual(a);
    expect(await seats(a[0] as number)).toBe((before ?? 0) + 1);
    expect((await save(b)).ok).toBe(true);
    expect(await held()).toEqual(b);
    if (!b.includes(a[0] as number)) expect(await seats(a[0] as number)).toBe(before);
  });

  test("kiriman ulang dengan ID sama tidak dihitung dua kali", async () => {
    const [a] = combos() as [number[]];
    const requestId = crypto.randomUUID();
    const results = await Promise.all([save(a, { requestId }), save(a, { requestId })]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(results.filter((r) => r.ok && r.repeated)).toHaveLength(1);
    expect(await held()).toEqual(a);
  });

  test("satu kelas penuh berarti tidak ada yang berubah", async () => {
    const [a, b] = [combos()[0], combos().at(-1)] as [number[], number[]];
    await save(a);
    const target = b.find((id) => !a.includes(id)) as number;
    await db.update(t.sections).set({ capacity: sql`enrolled` }).where(eq(t.sections.id, target));
    const result = await save(b);
    expect(result).toMatchObject({ ok: false, code: "penuh", full: [target] });
    expect(await held()).toEqual(a);
  });

  test("server menolak bentrok, jumlah salah, tingkat lain, dan di luar periode", async () => {
    const pair = findConflicts(pool).find(([x, y]) => x.subjectId !== y.subjectId);
    const rest = pool.filter((s) => !pair?.some((p) => p.subjectId === s.subjectId));
    const extra = [rest[0], rest.find((s) => s.subjectId !== rest[0]?.subjectId)];
    expect(await save([...(pair ?? []), ...extra].map((s) => s?.id as number))).toMatchObject({
      code: "bentrok",
    });
    const [a] = combos() as [number[]];
    expect(await save(a.slice(1))).toMatchObject({ code: "aturan" });
    const [other] = await db.select().from(t.sections).where(eq(t.sections.grade, "XII"));
    expect(await save([...a.slice(1), other?.id as number])).toMatchObject({ code: "tidak-ditemukan" });
    expect(await save(a, { now: new Date(Date.now() + 90 * 86_400_000) })).toMatchObject({ code: "tutup" });
    expect(await save(a, { now: new Date(Date.now() - 90 * 86_400_000) })).toMatchObject({ code: "tutup" });
    expect(await held()).toEqual([]);
  });

  test("admin boleh mengatur setelah periode tutup, tapi tidak melewati kuota", async () => {
    const [a] = combos() as [number[]];
    const later = { admin: "Admin", now: new Date(Date.now() + 90 * 86_400_000) };
    expect((await save(a.slice(1), later)).ok).toBe(true);
    await db
      .update(t.sections)
      .set({ capacity: sql`enrolled` })
      .where(eq(t.sections.id, a[0] as number));
    expect(await save(a, later)).toMatchObject({ code: "penuh" });
    expect((await save([], later)).ok).toBe(true);
    expect(await held()).toEqual([]);
  });

  test("rebutan kursi: tidak ada kelas kelebihan isi dan hitungan selalu cocok", async () => {
    const rivals = await db
      .select({ id: t.users.id })
      .from(t.users)
      .innerJoin(t.classes, eq(t.classes.id, t.users.classId))
      .where(eq(t.classes.grade, "X"));
    const all = combos();
    const results = await Promise.all(
      rivals.map((r, i) =>
        saveSelection(db, {
          studentId: r.id,
          sectionIds: all[i % 4] as number[],
          requestId: crypto.randomUUID(),
        }),
      ),
    );
    expect(results.some((r) => r.ok)).toBe(true);
    expect(results.some((r) => !r.ok && r.code === "penuh")).toBe(true);
    const rows = await db.select().from(t.sections);
    const counts = await db
      .select({ id: t.enrollments.sectionId, n: sql<number>`count(*)::int` })
      .from(t.enrollments)
      .groupBy(t.enrollments.sectionId);
    for (const row of rows) {
      expect(row.enrolled).toBeLessThanOrEqual(row.capacity);
      expect(row.enrolled).toBe(counts.find((c) => c.id === row.id)?.n ?? 0);
    }
  });
});

test("data demo: guru dan ruangan tidak dobel, GEO1 bentrok SOS1 dan dua-duanya penuh", async () => {
  const rows = await db.select().from(t.sections);
  for (const [a, b] of findConflicts(rows)) {
    expect(a.teacherId).not.toBe(b.teacherId);
    expect(a.roomId).not.toBe(b.roomId);
  }
  const [geo, sos] = ["GEO1", "SOS1"].map((code) => pool.find((s) => s.code === code));
  expect(geo?.enrolled).toBe(geo?.capacity);
  expect(sos?.enrolled).toBe(sos?.capacity);
});

test("seed demo menolak database sekolah sungguhan", async () => {
  await db.update(t.settings).set({ isDemo: false });
  await expect(seedDemo(db)).rejects.toThrow("bukan demo");
  await db.update(t.settings).set({ isDemo: true });
});

test("password disimpan sebagai hash", async () => {
  const [user] = await db.select().from(t.users).limit(1);
  expect(user?.passwordHash).not.toContain(DEMO_PASSWORD);
  expect(await verifyPassword(DEMO_PASSWORD, user?.passwordHash ?? "")).toBe(true);
  expect(await verifyPassword("salah", user?.passwordHash ?? "")).toBe(false);
});

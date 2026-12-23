/**
 * Simulasi rebutan kelas: ratusan siswa menyimpan pilihan bersamaan, lalu isi database diaudit.
 * Butuh Postgres kosong atau berisi demo: DATABASE_URL=... bun run war 500
 */
import { eq, sql } from "drizzle-orm";
import { openPostgres } from "../src/db";
import { classes, enrollments, sections, settings, users } from "../src/db/schema";
import { seedDemo } from "../src/db/seed-demo";
import { arrange } from "../src/lib/schedule";
import { saveSelection } from "../src/lib/selection";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Isi DATABASE_URL dulu.");
const count = Number(process.argv[2] ?? 500);
const { db, close } = await openPostgres(url, 20);
await seedDemo(db);

const [home] = await db.select().from(classes).where(eq(classes.grade, "X"));
const students = await db
  .insert(users)
  .values(
    Array.from({ length: count }, (_, i) => ({
      role: "siswa" as const,
      username: `war${i}`,
      name: `Siswa Uji ${i}`,
      passwordHash: "-",
      classId: home?.id,
    })),
  )
  .returning();
// Kursi dibuat sedikit kurang dari permintaan: sebagian siswa pasti kehabisan.
await db
  .update(sections)
  .set({ capacity: sql`${sections.enrolled} + ${Math.ceil((count * 4 * 0.9) / 32)}::int` });
const pool = await db.select().from(sections).where(eq(sections.grade, "XI"));
const subjectIds = [...new Set(pool.map((s) => s.subjectId))];

const times: number[] = [];
const tally: Record<string, number> = {};
const begin = performance.now();
await Promise.all(
  students.map(async (student, i) => {
    const wanted = subjectIds.toSorted(() => Math.random() - 0.5).slice(0, 4);
    const combo = arrange(
      wanted,
      pool.map((s) => ({ ...s, enrolled: 0 })),
      { limit: 5 },
    )[i % 5];
    if (!combo) return;
    const input = {
      studentId: student.id,
      sectionIds: combo.map((s) => s.id),
      requestId: crypto.randomUUID(),
    };
    const start = performance.now();
    // Tiap siswa menekan Simpan dua kali, seperti saat jaringan lambat.
    const [first] = await Promise.all([saveSelection(db, input), saveSelection(db, input)]);
    times.push(performance.now() - start);
    const outcome = first.ok ? "tersimpan" : first.code;
    tally[outcome] = (tally[outcome] ?? 0) + 1;
  }),
);
const seconds = (performance.now() - begin) / 1000;

const audit = await db.execute<{ over: number; drift: number; dupes: number }>(sql`select
  (select count(*)::int from ${sections} where enrolled > capacity) as over,
  (select count(*)::int from ${sections} s where enrolled <> (select count(*) from ${enrollments} e where e.section_id = s.id)) as drift,
  (select count(*)::int from (select e.student_id from ${enrollments} e join ${sections} s on s.id = e.section_id group by e.student_id, s.subject_id having count(*) > 1) d) as dupes`);
times.sort((a, b) => a - b);
console.log({
  siswa: count,
  kiriman: times.length * 2,
  hasil: tally,
  detik: Number(seconds.toFixed(2)),
  p95ms: Math.round(times[Math.floor(times.length * 0.95)] ?? 0),
  kelasKelebihanIsi: audit.rows[0]?.over,
  hitunganMeleset: audit.rows[0]?.drift,
  mapelDobel: audit.rows[0]?.dupes,
  sekolah: (await db.select({ n: settings.schoolName }).from(settings))[0]?.n,
});
await close();
if (audit.rows[0]?.over || audit.rows[0]?.drift || audit.rows[0]?.dupes) process.exit(1);

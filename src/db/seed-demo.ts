import { sql } from "drizzle-orm";
import { hashPassword } from "@/lib/password";
import { arrange, type Meeting } from "@/lib/schedule";
import type { Db } from ".";
import * as t from "./schema";

export const DEMO_PASSWORD = "picksu3demo";

const SUBJECTS = [
  ["BIO", "Biologi", "hijau", 0],
  ["FIS", "Fisika", "biru", 0],
  ["KIM", "Kimia", "toska", 0],
  ["MTKL", "Matematika Tingkat Lanjut", "ungu", 0],
  ["INF", "Informatika", "toska", 0],
  ["EKO", "Ekonomi", "kuning", 1],
  ["GEO", "Geografi", "cokelat", 1],
  ["SOS", "Sosiologi", "jingga", 1],
  ["SEJ", "Sejarah Tingkat Lanjut", "cokelat", 1],
  ["ING", "Bahasa Inggris Tingkat Lanjut", "merahmuda", 2],
  ["JEP", "Bahasa Jepang", "merahmuda", 2],
  ["PKWU", "Prakarya dan Kewirausahaan", "kuning", 2],
] as const;

const m = (day: number, from: number, to: number): Meeting => ({ day, from, to });
const BLOCKS: Meeting[][] = [
  [m(1, 1, 3), m(3, 1, 2)],
  [m(1, 4, 5), m(4, 1, 3)],
  [m(2, 1, 3), m(4, 4, 5)],
  [m(2, 4, 5), m(5, 1, 3)],
  [m(3, 3, 5), m(5, 4, 5)],
  [m(1, 7, 9), m(3, 7, 8)],
];
// Blok tiap kelas mapel. GEO1 dan SOS1 sengaja di blok yang sama: kasus bentrok klasik.
const SECTION_BLOCKS = [
  [0, 2, 4],
  [1, 3, 5],
  [2, 0],
  [3, 1, 4],
  [4, 0],
  [5, 2, 1],
  [1, 4, 3],
  [1, 5, 3],
  [0, 3],
  [2, 5, 0],
  [3, 4],
  [5, 2],
];

const FIRST =
  "Adinda Bagas Citra Damar Elok Farhan Gita Hanif Intan Jati Kirana Laras Mahesa Nadia Oka Putri Raka Sekar Tegar Utari Vino Wulan Yoga Zahra Bintang Cahya Dimas Embun Galih Melati".split(
    " ",
  );
const LAST =
  "Adiwangsa Baskara Candrakirana Darmawangsa Erlangga Gumelar Hastungkara Indrawan Jayanegara Kertanegara Lesmana Mandalawangi Nugraha Pradipta Ranggawuni Samudra Tirtayasa Wirabumi Purnama Sasmita".split(
    " ",
  );

/** Acak yang bisa diulang, supaya demo selalu kembali ke keadaan yang sama. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const at = <T>(list: readonly T[], i: number) => list[i % list.length] as T;

/** Kosongkan database lalu isi dengan sekolah fiktif. Menolak kalau isinya data sekolah sungguhan. */
export async function seedDemo(db: Db, now = new Date()) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const random = seededRandom(2027);
  await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(t.settings);
    if (existing && !existing.isDemo)
      throw new Error("Database ini berisi data sekolah, bukan demo. Seed dibatalkan.");
    await tx.execute(
      sql`truncate ${t.settings}, ${t.classes}, ${t.users}, ${t.sessions}, ${t.loginAttempts}, ${t.subjectGroups}, ${t.subjects}, ${t.rooms}, ${t.sections}, ${t.windows}, ${t.selections}, ${t.enrollments}, ${t.activity} restart identity cascade`,
    );

    const clock = (minutes: number) =>
      `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    await tx.insert(t.settings).values({
      schoolName: "SMA Merpati Jingga",
      address: "Jalan Layang-Layang 27",
      city: "Kota Contoh",
      academicYear: "2027/2028",
      periods: Array.from({ length: 9 }, (_, i) => {
        const start = 7 * 60 + i * 45 + (i >= 4 ? 15 : 0) + (i >= 6 ? 30 : 0);
        return { start: clock(start), end: clock(start + 45) };
      }),
      isDemo: true,
    });

    const groups = await tx
      .insert(t.subjectGroups)
      .values([{ name: "MIPA" }, { name: "IPS" }, { name: "Bahasa dan Vokasi" }])
      .returning();
    const subjects = await tx
      .insert(t.subjects)
      .values(SUBJECTS.map(([code, name, color, g]) => ({ code, name, color, groupId: groups[g]?.id })))
      .returning();
    const rooms = await tx
      .insert(t.rooms)
      .values(Array.from({ length: 14 }, (_, i) => ({ name: `Ruang ${201 + i}` })))
      .returning();
    const classes = await tx
      .insert(t.classes)
      .values(
        ["X-1", "X-2", "X-3", "X-4", "XI-1", "XI-2", "XI-3"].map((name) => ({
          name,
          grade: name.split("-")[0] as string,
        })),
      )
      .returning();

    const usedNames = new Set<string>();
    const personName = () => {
      for (;;) {
        const name = `${at(FIRST, Math.floor(random() * 1000))} ${at(LAST, Math.floor(random() * 1000))}`;
        if (!usedNames.has(name)) {
          usedNames.add(name);
          return name;
        }
      }
    };
    const account = { passwordHash, mustChangePassword: false };

    await tx
      .insert(t.users)
      .values({ ...account, role: "admin", username: "admin", name: "Admin Kurikulum" });
    const teachers = await tx
      .insert(t.users)
      .values(
        subjects.map((s, i) => ({
          ...account,
          role: "guru" as const,
          username: i === 0 ? "guru" : `guru.${s.code.toLowerCase()}`,
          name: `${personName()}, S.Pd.`,
          idNumber: `G${String(i + 1).padStart(3, "0")}`,
        })),
      )
      .returning();
    const students = await tx
      .insert(t.users)
      .values(
        classes.flatMap((c, ci) =>
          Array.from({ length: 24 }, (_, i) => {
            const nis = `27${String(ci + 1).padStart(2, "0")}${String(i + 1).padStart(2, "0")}`;
            return {
              ...account,
              role: "siswa" as const,
              username: ci === 0 && i === 0 ? "siswa" : nis,
              name: personName(),
              idNumber: nis,
              gender: random() < 0.5 ? ("L" as const) : ("P" as const),
              classId: c.id,
            };
          }),
        ),
      )
      .returning();

    // Kelas XII memakai urutan blok yang digeser tiga, supaya guru dan ruangan tidak dobel.
    const roomUse = new Map<number, number>();
    const sectionRows = ["XI", "XII"].flatMap((grade, g) =>
      SECTION_BLOCKS.flatMap((blocks, si) =>
        blocks.map((block, n) => ({ grade, si, n, block: g === 0 ? block : unusedBlock(blocks, n) })),
      ),
    );
    const sections = await tx
      .insert(t.sections)
      .values(
        sectionRows.map(({ grade, si, n, block }) => {
          const used = roomUse.get(block) ?? 0;
          roomUse.set(block, used + 1);
          return {
            subjectId: subjects[si]?.id as number,
            code: `${subjects[si]?.code}${n + 1}`,
            grade,
            teacherId: teachers[si]?.id,
            roomId: rooms[used]?.id,
            // Kelas pertama kecil supaya cepat penuh; sisanya longgar supaya demo selalu bisa dicoba.
            capacity: n === 0 ? 15 : 24,
            meetings: BLOCKS[block] as Meeting[],
          };
        }),
      )
      .returning();

    const hour = 3_600_000;
    // Pukul 23.59 WIB dua minggu lagi.
    const closesAt = new Date(now.getTime() + 14 * 24 * hour);
    closesAt.setUTCHours(16, 59, 0, 0);
    await tx.insert(t.windows).values(
      [
        { classGrade: "X", targetGrade: "XI" },
        { classGrade: "XI", targetGrade: "XII" },
      ].map((w) => ({
        ...w,
        opensAt: new Date(now.getTime() - 24 * hour),
        closesAt,
        minSubjects: 4,
        maxSubjects: 5,
      })),
    );

    const enrolled: (typeof t.enrollments.$inferInsert)[] = [];
    const chosen: (typeof t.selections.$inferInsert)[] = [];
    const live = sections.map((s) => ({ ...s }));
    for (const student of students) {
      // Akun contoh dan sekitar sepertiga siswa lain belum memilih.
      if (student.username === "siswa" || random() < 0.36) continue;
      const target = classes.find((c) => c.id === student.classId)?.grade === "X" ? "XI" : "XII";
      const pool = live.filter((s) => s.grade === target);
      for (let attempt = 0; attempt < 12; attempt++) {
        const popular = [6, 7, 0, 3, 5];
        const ids = new Set<number>();
        while (ids.size < 4) {
          const i =
            random() < 0.45 ? at(popular, Math.floor(random() * 5)) : Math.floor(random() * SUBJECTS.length);
          ids.add(subjects[i]?.id as number);
        }
        // GEO1 dan SOS1 paling diincar, jadi penuh duluan.
        const prefer = new Set(pool.filter((s) => /^(GEO|SOS|BIO|MTKL)1$/.test(s.code)).map((s) => s.id));
        const [combo] = arrange([...ids], pool, { prefer, limit: 1 });
        if (!combo) continue;
        const time = new Date(now.getTime() - 23 * hour + Math.floor(random() * 20 * hour));
        for (const s of combo) {
          s.enrolled++;
          enrolled.push({ studentId: student.id, sectionId: s.id, createdAt: time });
        }
        chosen.push({
          studentId: student.id,
          requestId: crypto.randomUUID(),
          firstSavedAt: time,
          updatedAt: time,
        });
        break;
      }
    }
    await tx.insert(t.enrollments).values(enrolled);
    await tx.insert(t.selections).values(chosen);
    await tx.execute(
      sql`update ${t.sections} s set enrolled = (select count(*) from ${t.enrollments} e where e.section_id = s.id)`,
    );
    await tx.insert(t.activity).values({ at: now, actor: "Sistem", detail: "Data demo diisi ulang" });
  });
}

/** Blok untuk kelas XII: yang belum dipakai guru yang sama di kelas XI. */
function unusedBlock(taken: number[], n: number) {
  const free = BLOCKS.map((_, i) => i).filter((i) => !taken.includes(i));
  return free[n % free.length] as number;
}

import { eq, inArray, sql } from "drizzle-orm";
import type { Db, Tx } from "@/db";
import {
  activity,
  classes,
  enrollments,
  sections,
  selections,
  subjectGroups,
  subjects,
  users,
  windows,
} from "@/db/schema";
import { findConflicts, ruleProblems } from "./schedule";

export type SaveResult =
  | { ok: true; repeated: boolean }
  | {
      ok: false;
      code: "tutup" | "aturan" | "bentrok" | "penuh" | "tidak-ditemukan";
      message: string;
      /** ID kelas yang keburu penuh, supaya layar bisa langsung mencari gantinya. */
      full?: number[];
    };

class Rejected extends Error {
  constructor(readonly result: SaveResult & { ok: false }) {
    super(result.message);
  }
}

const reject = (code: (SaveResult & { ok: false })["code"], message: string, full?: number[]): never => {
  throw new Rejected({ ok: false, code, message, full });
};

export async function getStudentWindow(db: Tx, studentId: number) {
  const [row] = await db
    .select({ window: windows, className: classes.name, classGrade: classes.grade })
    .from(users)
    .innerJoin(classes, eq(users.classId, classes.id))
    .leftJoin(windows, eq(windows.classGrade, classes.grade))
    .where(eq(users.id, studentId));
  return row;
}

type SaveInput = {
  studentId: number;
  sectionIds: number[];
  requestId: string;
  /** Diisi kalau admin yang mengatur: periode dan aturan jumlah tidak berlaku, kuota dan bentrok tetap. */
  admin?: string;
  now?: Date;
};

/**
 * Simpan pilihan siswa. Semua kelas tersimpan, atau tidak ada yang berubah sama sekali:
 * siswa yang gagal pindah tetap memegang kursi lamanya.
 */
export async function saveSelection(db: Db, input: SaveInput): Promise<SaveResult> {
  const { studentId, requestId, admin, now = new Date() } = input;
  const wantedIds = [...new Set(input.sectionIds)];
  try {
    return await db.transaction(async (tx): Promise<SaveResult> => {
      // Kunci baris siswa: dua kiriman dari siswa yang sama diproses bergantian.
      const [student] = await tx
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(sql`${users.id} = ${studentId} and ${users.role} = 'siswa' and ${users.active}`)
        .for("update");
      if (!student) return reject("tidak-ditemukan", "Siswa tidak ditemukan.");

      const [previous] = await tx.select().from(selections).where(eq(selections.studentId, studentId));
      if (previous?.requestId === requestId) return { ok: true, repeated: true };

      const window = (await getStudentWindow(tx, studentId))?.window;
      if (!window) return reject("tutup", "Belum ada periode pemilihan untuk tingkat ini.");
      if (!admin && now < window.opensAt) reject("tutup", "Periode pemilihan belum dibuka.");
      if (!admin && now >= window.closesAt) reject("tutup", "Periode pemilihan sudah ditutup.");

      const currentIds = (
        await tx
          .select({ id: enrollments.sectionId })
          .from(enrollments)
          .where(eq(enrollments.studentId, studentId))
      ).map((r) => r.id);
      const added = wantedIds.filter((id) => !currentIds.includes(id));
      const removed = currentIds.filter((id) => !wantedIds.includes(id));

      // Urutan kunci selalu dari ID terkecil, supaya transaksi yang berebut tidak saling mengunci.
      const touched = [...new Set([...wantedIds, ...currentIds])];
      const locked = touched.length
        ? await tx
            .select()
            .from(sections)
            .where(inArray(sections.id, touched))
            .orderBy(sections.id)
            .for("update")
        : [];
      const wanted = locked.filter((s) => wantedIds.includes(s.id));

      if (wanted.length !== wantedIds.length || wanted.some((s) => s.grade !== window.targetGrade))
        reject("tidak-ditemukan", "Ada kelas yang sudah tidak tersedia. Muat ulang halaman ini.");

      const subjectIds = wanted.map((s) => s.subjectId);
      if (new Set(subjectIds).size !== subjectIds.length)
        reject("aturan", "Satu mapel hanya boleh diambil di satu kelas.");

      if (!admin) {
        const [picked, groups] = [
          subjectIds.length ? await tx.select().from(subjects).where(inArray(subjects.id, subjectIds)) : [],
          await tx.select().from(subjectGroups),
        ];
        const problems = ruleProblems(picked, window, groups);
        if (problems.length > 0) reject("aturan", problems.join(" "));
      }

      const conflict = findConflicts(wanted)[0];
      if (conflict) reject("bentrok", `Jadwal ${conflict[0].code} dan ${conflict[1].code} bentrok.`);

      const full = wanted.filter((s) => added.includes(s.id) && s.enrolled >= s.capacity);
      if (full.length > 0)
        reject(
          "penuh",
          `Kelas ${full.map((s) => s.code).join(" dan ")} baru saja penuh. Pilihanmu belum diubah.`,
          full.map((s) => s.id),
        );

      if (removed.length > 0) {
        await tx
          .delete(enrollments)
          .where(sql`${enrollments.studentId} = ${studentId} and ${inArray(enrollments.sectionId, removed)}`);
        await tx
          .update(sections)
          .set({ enrolled: sql`${sections.enrolled} - 1` })
          .where(inArray(sections.id, removed));
      }
      if (added.length > 0) {
        await tx.insert(enrollments).values(
          added.map((sectionId) => ({
            studentId,
            sectionId,
            source: admin ? ("admin" as const) : ("siswa" as const),
          })),
        );
        await tx
          .update(sections)
          .set({ enrolled: sql`${sections.enrolled} + 1` })
          .where(inArray(sections.id, added));
      }

      if (wantedIds.length === 0) await tx.delete(selections).where(eq(selections.studentId, studentId));
      else
        await tx
          .insert(selections)
          .values({ studentId, requestId, firstSavedAt: now, updatedAt: now })
          .onConflictDoUpdate({ target: selections.studentId, set: { requestId, updatedAt: now } });

      const codes = wanted.map((s) => s.code).join(", ") || "(kosong)";
      await tx.insert(activity).values({
        actor: admin ?? student.name,
        detail: `${admin ? `Mengatur pilihan ${student.name}` : "Menyimpan pilihan"}: ${codes}`,
      });
      return { ok: true, repeated: false };
    });
  } catch (error) {
    if (error instanceof Rejected) return error.result;
    throw error;
  }
}

import "server-only";
import { and, asc, eq, inArray, type SQL } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db";
import {
  classes,
  enrollments,
  rooms,
  sections,
  selections,
  settings,
  subjectGroups,
  subjects,
  users,
} from "@/db/schema";

export const getSettings = cache(async () => {
  const [row] = await (await getDb()).select().from(settings);
  if (!row) throw new Error("Data sekolah belum disiapkan. Jalankan `bun run db:create-admin`.");
  return row;
});

export async function listSections(where?: SQL) {
  const rows = await (await getDb())
    .select({
      id: sections.id,
      code: sections.code,
      grade: sections.grade,
      capacity: sections.capacity,
      enrolled: sections.enrolled,
      meetings: sections.meetings,
      subjectId: sections.subjectId,
      subject: subjects.name,
      color: subjects.color,
      teacherId: sections.teacherId,
      teacher: users.name,
      roomId: sections.roomId,
      room: rooms.name,
    })
    .from(sections)
    .innerJoin(subjects, eq(subjects.id, sections.subjectId))
    .leftJoin(users, eq(users.id, sections.teacherId))
    .leftJoin(rooms, eq(rooms.id, sections.roomId))
    .where(where)
    .orderBy(asc(sections.grade), asc(subjects.name), asc(sections.code));
  return rows;
}
export type SectionRow = Awaited<ReturnType<typeof listSections>>[number];

export async function studentSections(studentId: number) {
  const db = await getDb();
  const held = db
    .select({ id: enrollments.sectionId })
    .from(enrollments)
    .where(eq(enrollments.studentId, studentId));
  return listSections(inArray(sections.id, held));
}

export async function roster(sectionId: number) {
  return (await getDb())
    .select({
      id: users.id,
      name: users.name,
      idNumber: users.idNumber,
      gender: users.gender,
      className: classes.name,
      source: enrollments.source,
    })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.studentId))
    .leftJoin(classes, eq(classes.id, users.classId))
    .where(eq(enrollments.sectionId, sectionId))
    .orderBy(asc(classes.name), asc(users.name));
}

export async function listStudents(where?: SQL) {
  return (await getDb())
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      idNumber: users.idNumber,
      gender: users.gender,
      active: users.active,
      classId: users.classId,
      className: classes.name,
      grade: classes.grade,
      savedAt: selections.updatedAt,
    })
    .from(users)
    .leftJoin(classes, eq(classes.id, users.classId))
    .leftJoin(selections, eq(selections.studentId, users.id))
    .where(and(eq(users.role, "siswa"), where))
    .orderBy(asc(classes.name), asc(users.name));
}

export async function subjectCatalog() {
  const db = await getDb();
  const [list, groups] = await Promise.all([
    db.select().from(subjects).orderBy(asc(subjects.name)),
    db.select().from(subjectGroups).orderBy(asc(subjectGroups.id)),
  ]);
  return { subjects: list, groups };
}

/** Kode kelas yang dipegang setiap siswa, untuk laporan. */
export async function codesByStudent() {
  const rows = await (await getDb())
    .select({ studentId: enrollments.studentId, code: sections.code })
    .from(enrollments)
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .orderBy(asc(sections.code));
  const map = new Map<number, string[]>();
  for (const row of rows) map.set(row.studentId, [...(map.get(row.studentId) ?? []), row.code]);
  return map;
}

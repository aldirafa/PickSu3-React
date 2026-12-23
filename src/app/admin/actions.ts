"use server";

import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState, Credential } from "@/components/action-form";
import { type Db, getDb, type Tx } from "@/db";
import {
  activity,
  classes,
  enrollments,
  rooms,
  sections,
  selections,
  sessions,
  settings,
  subjectGroups,
  subjects,
  users,
  windows,
} from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { COLORS } from "@/lib/colors";
import { getSettings } from "@/lib/data";
import { isDemoSite } from "@/lib/demo";
import { hashPassword, randomPassword } from "@/lib/password";
import { findConflicts, type Meeting, meetingText, overlaps } from "@/lib/schedule";
import { fromLocalInput } from "@/lib/time";

class UserError extends Error {}
type Done = { message: string; log?: string; credentials?: Credential[] };

function explain(error: unknown): string {
  if (error instanceof UserError) return error.message;
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? "Isian belum benar.";
  const cause = (error as { cause?: { code?: string } }).cause ?? (error as { code?: string });
  if (cause?.code === "23505") return "Nama atau kode itu sudah dipakai.";
  if (cause?.code === "23503") return "Masih dipakai di data lain, jadi belum bisa dihapus.";
  console.error(error);
  return "Belum tersimpan karena gangguan server. Coba lagi.";
}

/** Bungkus semua aksi admin: cek peran, tangani galat, catat aktivitas. */
async function run(
  work: (db: Db, form: Record<string, string>) => Promise<Done>,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("admin");
  const db = await getDb();
  const values = Object.fromEntries(
    [...form].flatMap(([k, v]) => (typeof v === "string" ? [[k, v.trim()] as const] : [])),
  );
  try {
    const { message, log, credentials } = await work(db, values);
    if (log) await db.insert(activity).values({ actor: admin.name, detail: log });
    revalidatePath("/admin", "layout");
    return { ok: true, message, credentials };
  } catch (error) {
    return { ok: false, message: explain(error) };
  }
}

const text = (label: string, max = 120) =>
  z.string().min(1, `${label} belum diisi.`).max(max, `${label} terlalu panjang.`);
const number = (label: string, min: number, max: number) =>
  z.coerce
    .number(`${label} harus angka.`)
    .int()
    .min(min, `${label} minimal ${min}.`)
    .max(max, `${label} maksimal ${max}.`);
const id = z.coerce.number().int().positive("Pilih dulu datanya.");
const optionalId = z
  .string()
  .optional()
  .transform((v) => (v ? Number(v) : null));

const DELETABLE = {
  mapel: { table: subjects, label: "Mapel" },
  kelompok: { table: subjectGroups, label: "Kelompok" },
  ruangan: { table: rooms, label: "Ruangan" },
  kelas: { table: classes, label: "Kelas" },
  periode: { table: windows, label: "Periode" },
  kelasmapel: { table: sections, label: "Kelas mapel" },
} as const;

export async function removeItem(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const kind = z.enum(Object.keys(DELETABLE) as [keyof typeof DELETABLE]).parse(f.kind);
    const { table, label } = DELETABLE[kind];
    await db.delete(table).where(eq(table.id, id.parse(f.id)));
    return { message: `${label} dihapus.`, log: `Menghapus ${label.toLowerCase()} ${f.name ?? ""}` };
  }, form);
}

export async function saveSubject(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const data = z
      .object({
        code: text("Kode", 12),
        name: text("Nama mapel"),
        color: z.enum(COLORS),
        groupId: optionalId,
      })
      .parse(f);
    if (f.id)
      await db
        .update(subjects)
        .set(data)
        .where(eq(subjects.id, id.parse(f.id)));
    else await db.insert(subjects).values(data);
    return { message: `${data.name} tersimpan.`, log: `Menyimpan mapel ${data.name}` };
  }, form);
}

export async function saveGroup(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const data = {
      name: text("Nama kelompok").parse(f.name),
      minPick: number("Minimal", 0, 20).parse(f.minPick || 0),
      maxPick: f.maxPick ? number("Maksimal", 0, 20).parse(f.maxPick) : null,
    };
    if (data.maxPick !== null && data.maxPick < data.minPick)
      throw new UserError("Maksimal tidak boleh lebih kecil dari minimal.");
    if (f.id)
      await db
        .update(subjectGroups)
        .set(data)
        .where(eq(subjectGroups.id, id.parse(f.id)));
    else await db.insert(subjectGroups).values(data);
    return { message: `Kelompok ${data.name} tersimpan.`, log: `Menyimpan kelompok ${data.name}` };
  }, form);
}

export async function saveNamed(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    if (f.kind === "ruangan") {
      const name = text("Nama ruangan").parse(f.name);
      await db.insert(rooms).values({ name });
      return { message: `${name} ditambahkan.`, log: `Menambah ruangan ${name}` };
    }
    const data = { name: text("Nama kelas", 30).parse(f.name), grade: text("Tingkat", 20).parse(f.grade) };
    await db.insert(classes).values(data);
    return { message: `Kelas ${data.name} ditambahkan.`, log: `Menambah kelas ${data.name}` };
  }, form);
}

export async function saveWindow(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const { utcOffset } = await getSettings();
    const data = {
      classGrade: text("Tingkat siswa", 20).parse(f.classGrade),
      targetGrade: text("Tingkat kelas mapel", 20).parse(f.targetGrade),
      opensAt: fromLocalInput(text("Waktu buka").parse(f.opensAt), utcOffset),
      closesAt: fromLocalInput(text("Waktu tutup").parse(f.closesAt), utcOffset),
      minSubjects: number("Minimal mapel", 1, 20).parse(f.minSubjects),
      maxSubjects: number("Maksimal mapel", 1, 20).parse(f.maxSubjects),
    };
    if (!(data.closesAt > data.opensAt)) throw new UserError("Waktu tutup harus setelah waktu buka.");
    if (data.maxSubjects < data.minSubjects)
      throw new UserError("Maksimal mapel tidak boleh lebih kecil dari minimal.");
    if (f.id)
      await db
        .update(windows)
        .set(data)
        .where(eq(windows.id, id.parse(f.id)));
    else await db.insert(windows).values(data);
    return {
      message: `Periode kelas ${data.classGrade} tersimpan.`,
      log: `Menyimpan periode kelas ${data.classGrade}`,
    };
  }, form);
}

function parseMeetings(f: Record<string, string>, days: number, periods: number): Meeting[] {
  const meetings = [0, 1, 2, 3].flatMap((i) => {
    if (!f[`day${i}`]) return [];
    const from = number("Jam mulai", 1, periods).parse(f[`from${i}`]);
    const to = number("Jam selesai", 1, periods).parse(f[`to${i}`]);
    if (to < from) throw new UserError("Jam selesai tidak boleh sebelum jam mulai.");
    return [{ day: number("Hari", 1, days).parse(f[`day${i}`]), from, to }];
  });
  if (meetings.length === 0) throw new UserError("Isi minimal satu pertemuan.");
  if (findConflicts(meetings.map((m) => ({ meetings: [m] }))).length > 0)
    throw new UserError("Pertemuan kelas ini saling bertabrakan.");
  return meetings;
}

/** Jadwal kelas yang sudah berisi hanya boleh pindah kalau tidak ada siswa yang jadi bentrok. */
async function countNewClashes(tx: Tx, sectionId: number, meetings: Meeting[]) {
  const members = tx
    .select({ id: enrollments.studentId })
    .from(enrollments)
    .where(eq(enrollments.sectionId, sectionId));
  const others = await tx
    .select({ studentId: enrollments.studentId, meetings: sections.meetings })
    .from(enrollments)
    .innerJoin(sections, eq(sections.id, enrollments.sectionId))
    .where(and(inArray(enrollments.studentId, members), ne(enrollments.sectionId, sectionId)));
  return new Set(others.filter((o) => overlaps(o.meetings, meetings)).map((o) => o.studentId)).size;
}

export async function saveSection(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const { days, periods } = await getSettings();
    const data = {
      subjectId: id.parse(f.subjectId),
      code: text("Kode kelas", 20).parse(f.code),
      grade: text("Tingkat", 20).parse(f.grade),
      teacherId: optionalId.parse(f.teacherId),
      roomId: optionalId.parse(f.roomId),
      capacity: number("Kuota", 1, 500).parse(f.capacity),
      meetings: parseMeetings(f, days, periods.length),
    };
    const sectionId = f.id ? id.parse(f.id) : 0;
    await db.transaction(async (tx) => {
      const [current] = sectionId
        ? await tx.select().from(sections).where(eq(sections.id, sectionId)).for("update")
        : [];
      if (sectionId && !current) throw new UserError("Kelas ini sudah dihapus.");
      if (current && current.enrolled > data.capacity)
        throw new UserError(`Kuota tidak bisa di bawah jumlah siswa sekarang (${current.enrolled}).`);
      if (current && current.enrolled > 0) {
        if (current.subjectId !== data.subjectId || current.grade !== data.grade)
          throw new UserError("Mapel dan tingkat tidak bisa diganti karena kelas ini sudah ada siswanya.");
        const clashes = await countNewClashes(tx, sectionId, data.meetings);
        if (clashes > 0)
          throw new UserError(`Jadwal baru membuat ${clashes} siswa bentrok. Pindahkan mereka dulu.`);
      }
      for (const other of await tx.select().from(sections).where(ne(sections.id, sectionId))) {
        if (!overlaps(other.meetings, data.meetings)) continue;
        const when = meetingText(other.meetings);
        if (data.teacherId && other.teacherId === data.teacherId)
          throw new UserError(`Guru ini sudah mengajar ${other.code} (${other.grade}) di ${when}.`);
        if (data.roomId && other.roomId === data.roomId)
          throw new UserError(`Ruangan ini sudah dipakai ${other.code} (${other.grade}) di ${when}.`);
      }
      if (current) await tx.update(sections).set(data).where(eq(sections.id, sectionId));
      else await tx.insert(sections).values(data);
    });
    return { message: `${data.code} tersimpan.`, log: `Menyimpan kelas mapel ${data.code} (${data.grade})` };
  }, form);
}

const username = z
  .string()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,40}$/, "Username 3–40 karakter: huruf, angka, titik, atau strip.");

export async function savePerson(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const role = z.enum(["guru", "siswa"]).parse(f.role);
    const data = {
      name: text("Nama").parse(f.name),
      username: username.parse(f.username),
      idNumber: z
        .string()
        .max(40)
        .parse(f.idNumber ?? ""),
      gender: z.enum(["L", "P", ""]).parse(f.gender ?? ""),
      classId: role === "siswa" ? id.parse(f.classId) : null,
      active: f.id ? f.active === "on" : true,
    };
    if (f.id) {
      const personId = id.parse(f.id);
      const [before] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, personId), eq(users.role, role)));
      if (!before) throw new UserError("Akun ini sudah tidak ada.");
      const holds =
        (await db.select().from(enrollments).where(eq(enrollments.studentId, personId)).limit(1)).length > 0;
      if (holds && !data.active)
        throw new UserError("Kosongkan dulu pilihan mapelnya, baru nonaktifkan akun ini.");
      if (holds && data.classId !== before.classId) await assertSameGrade(db, before.classId, data.classId);
      await db.update(users).set(data).where(eq(users.id, personId));
      if (!data.active) await db.delete(sessions).where(eq(sessions.userId, personId));
      return { message: `${data.name} tersimpan.`, log: `Mengubah akun ${data.name}` };
    }
    const password = randomPassword();
    await db.insert(users).values({ ...data, role, passwordHash: await hashPassword(password) });
    return {
      message: `Akun ${data.name} dibuat. Catat password awalnya sekarang, karena tidak akan ditampilkan lagi.`,
      log: `Membuat akun ${data.name}`,
      credentials: [{ name: data.name, username: data.username, password }],
    };
  }, form);
}

async function assertSameGrade(db: Tx, a: number | null, b: number | null) {
  const rows = await db
    .select()
    .from(classes)
    .where(inArray(classes.id, [a ?? 0, b ?? 0]));
  if (new Set(rows.map((r) => r.grade)).size > 1)
    throw new UserError("Siswa yang sudah memilih tidak bisa pindah tingkat. Kosongkan dulu pilihannya.");
}

export async function resetPassword(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const personId = id.parse(f.id);
    const password = randomPassword();
    const passwordHash = await hashPassword(password);
    const person = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set({ passwordHash, mustChangePassword: true })
        .where(and(eq(users.id, personId), ne(users.role, "admin")))
        .returning();
      await tx.delete(sessions).where(eq(sessions.userId, personId));
      return row;
    });
    if (!person) throw new UserError("Akun ini tidak bisa direset dari sini.");
    return {
      message: "Password baru dibuat. Catat sekarang, karena tidak akan ditampilkan lagi.",
      log: `Mereset password ${person.name}`,
      credentials: [{ name: person.name, username: person.username, password }],
    };
  }, form);
}

/** Baris: nomor induk, nama, kelas, L/P. Akun yang sudah ada hanya diperbarui nama dan kelasnya. */
export async function importStudents(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    const rows = parseRows(f.rows ?? "");
    if (rows.length === 0) throw new UserError("Tempel minimal satu baris data siswa.");
    if (rows.length > 500)
      throw new UserError("Maksimal 500 baris sekali impor. Bagi datanya menjadi beberapa bagian.");
    const classList = await db.select().from(classes);
    const parsed = rows.map(([idNumber = "", name = "", className = "", gender = ""], i) => {
      const at = `Baris ${i + 1}: `;
      const home = classList.find((c) => c.name.toLowerCase() === className.toLowerCase());
      const user = username.safeParse(idNumber);
      if (!user.success)
        throw new UserError(`${at}nomor induk "${idNumber}" tidak bisa dipakai sebagai username.`);
      if (!name) throw new UserError(`${at}nama belum diisi.`);
      if (!home) throw new UserError(`${at}kelas "${className}" belum terdaftar.`);
      const sex = gender.toUpperCase();
      return {
        username: user.data,
        idNumber,
        name,
        classId: home.id,
        gender: sex === "L" || sex === "P" ? sex : "",
      } as const;
    });
    if (new Set(parsed.map((p) => p.username)).size < parsed.length)
      throw new UserError("Ada nomor induk yang muncul dua kali.");

    const existing = await db
      .select({ id: users.id, username: users.username, role: users.role, classId: users.classId })
      .from(users)
      .where(
        inArray(
          users.username,
          parsed.map((p) => p.username),
        ),
      );
    const known = new Map(existing.map((u) => [u.username, u]));
    if (existing.some((u) => u.role !== "siswa"))
      throw new UserError("Ada nomor induk yang sama dengan username guru atau admin.");
    const holders = new Set(
      (await db.select({ id: selections.studentId }).from(selections)).map((s) => s.id),
    );

    const credentials = await Promise.all(
      parsed
        .filter((p) => !known.has(p.username))
        .map(async (p) => {
          const password = randomPassword();
          return { ...p, password, passwordHash: await hashPassword(password) };
        }),
    );
    await db.transaction(async (tx) => {
      for (const p of parsed) {
        const old = known.get(p.username);
        if (!old) continue;
        if (holders.has(old.id) && old.classId !== p.classId)
          await assertSameGrade(tx, old.classId, p.classId);
        await tx
          .update(users)
          .set({ name: p.name, classId: p.classId, gender: p.gender })
          .where(eq(users.id, old.id));
      }
      if (credentials.length > 0)
        await tx
          .insert(users)
          .values(credentials.map(({ password: _password, ...p }) => ({ ...p, role: "siswa" as const })));
    });
    const updated = parsed.length - credentials.length;
    return {
      message: `${credentials.length} akun baru dibuat, ${updated} diperbarui.${credentials.length ? " Unduh password awalnya sekarang, karena tidak akan ditampilkan lagi." : ""}`,
      log: `Mengimpor siswa: ${credentials.length} baru, ${updated} diperbarui`,
      credentials: credentials.map(({ name, username, password }) => ({ name, username, password })),
    };
  }, form);
}

/** Terima tempelan dari Excel/Sheets (tab) maupun CSV (koma atau titik koma, boleh berkutip). */
function parseRows(input: string): string[][] {
  const lines = input.split(/\r?\n/).filter((line) => line.trim());
  const first = lines[0] ?? "";
  const separator = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
  const rows = lines.map((line) => {
    const cells = [""];
    let quoted = false;
    for (const char of line) {
      if (char === '"') quoted = !quoted;
      else if (char === separator && !quoted) cells.push("");
      else cells[cells.length - 1] += char;
    }
    return cells.map((cell) => cell.trim());
  });
  return /^(nis|nomor|no)/i.test(rows[0]?.[0] ?? "") ? rows.slice(1) : rows;
}

const MAX_LOGO = 200_000;

export async function saveSchool(_: ActionState, form: FormData) {
  const logo = form.get("logo");
  return run(async (db, f) => {
    if (isDemoSite()) throw new UserError("Profil sekolah dikunci di situs demo.");
    const current = await getSettings();
    const count = number("Jumlah jam pelajaran", 1, 16).parse(f.periodCount);
    const days = number("Hari sekolah", 5, 6).parse(f.days);
    const used = await db.select({ meetings: sections.meetings }).from(sections);
    if (used.some((s) => s.meetings.some((m) => m.day > days || m.to > count)))
      throw new UserError("Masih ada kelas mapel di hari atau jam yang akan dihapus.");
    const data = {
      schoolName: text("Nama sekolah").parse(f.schoolName),
      address: z
        .string()
        .max(200)
        .parse(f.address ?? ""),
      city: z
        .string()
        .max(80)
        .parse(f.city ?? ""),
      academicYear: z
        .string()
        .regex(/^\d{4}\/\d{4}$/, "Tulis tahun ajaran seperti 2027/2028.")
        .parse(f.academicYear),
      utcOffset: number("Zona waktu", 7, 9).parse(f.utcOffset),
      days,
      periods: Array.from({ length: count }, (_, i) => ({
        start: f[`start${i}`] ?? "",
        end: f[`end${i}`] ?? "",
      })),
      logo: f.removeLogo === "on" ? null : ((await readLogo(logo)) ?? current.logo),
    };
    await db.update(settings).set(data);
    return { message: "Profil sekolah tersimpan.", log: "Mengubah profil sekolah" };
  }, form);
}

async function readLogo(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_LOGO) throw new UserError("Ukuran logo maksimal 200 KB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const type =
    bytes.subarray(0, 4).toString("hex") === "89504e47"
      ? "image/png"
      : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : null;
  if (!type) throw new UserError("Logo harus berupa PNG atau JPG.");
  return `data:${type};base64,${bytes.toString("base64")}`;
}

export async function clearSelections(_: ActionState, form: FormData) {
  return run(async (db, f) => {
    if (f.confirm !== "KOSONGKAN") throw new UserError("Ketik KOSONGKAN untuk melanjutkan.");
    await db.transaction(async (tx) => {
      await tx.select({ id: sections.id }).from(sections).orderBy(sections.id).for("update");
      await tx.delete(enrollments).where(sql`true`);
      await tx.delete(selections).where(sql`true`);
      await tx.update(sections).set({ enrolled: 0 });
    });
    return { message: "Semua pilihan siswa sudah dikosongkan.", log: "Mengosongkan semua pilihan siswa" };
  }, form);
}

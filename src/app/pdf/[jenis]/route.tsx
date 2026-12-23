import { renderToBuffer } from "@react-pdf/renderer";
import { and, eq, isNull } from "drizzle-orm";
import type { ReactElement } from "react";
import { getDb } from "@/db";
import { sections, selections, users } from "@/db/schema";
import { apiUser } from "@/lib/auth";
import { codesByStudent, getSettings, listSections, listStudents, roster, studentSections } from "@/lib/data";
import { toId } from "@/lib/ids";
import { Document, RosterSheet, Sheet, Table, Week } from "@/lib/pdf";
import { meetingText } from "@/lib/schedule";

export const maxDuration = 60;

type User = NonNullable<Awaited<ReturnType<typeof apiUser>>>;
type Report = { name: string; body: ReactElement | ReactElement[] } | null;

const COURSE_COLUMNS = [
  { label: "Kelas", width: "11%" },
  { label: "Mapel", width: "27%" },
  { label: "Jadwal", width: "29%" },
  { label: "Guru", width: "22%" },
  { label: "Ruangan", width: "11%" },
];

/** null berarti laporan tidak ada atau bukan hak pengguna ini. */
async function build(kind: string, id: number, user: User): Promise<Report> {
  const isAdmin = user.role === "admin";
  const school = await getSettings();
  const week = { days: school.days, periods: school.periods };

  if (kind === "jadwal") {
    const studentId = isAdmin ? id : user.role === "siswa" ? user.id : 0;
    const [[student], list] = await Promise.all([
      listStudents(eq(users.id, studentId)),
      studentSections(studentId),
    ]);
    if (!student || list.length === 0) return null;
    return {
      name: `jadwal-${student.username}`,
      body: (
        <Sheet
          school={school}
          title="Jadwal mata pelajaran pilihan"
          sub={`${student.name}, kelas ${student.className}, nomor induk ${student.idNumber}`}
        >
          <Week items={list} {...week} />
          <Table
            columns={COURSE_COLUMNS}
            rows={list.map((s) => [s.code, s.subject, meetingText(s.meetings), s.teacher, s.room])}
          />
        </Sheet>
      ),
    };
  }

  if (kind === "kelas") {
    if (user.role === "siswa") return null;
    const own = isAdmin ? undefined : eq(sections.teacherId, user.id);
    const [section] = await listSections(and(eq(sections.id, id), own));
    if (!section) return null;
    return {
      name: `daftar-${section.code}-${section.grade}`,
      body: <RosterSheet school={school} section={section} rows={await roster(id)} />,
    };
  }

  if (kind === "guru") {
    const teacherId = isAdmin ? id : user.role === "guru" ? user.id : 0;
    const [teacher] = await (await getDb())
      .select()
      .from(users)
      .where(and(eq(users.id, teacherId), eq(users.role, "guru")));
    if (!teacher) return null;
    const list = await listSections(eq(sections.teacherId, teacherId));
    return {
      name: `ringkasan-${teacher.username}`,
      body: (
        <Sheet
          school={school}
          title="Ringkasan kelas yang diajar"
          sub={`${teacher.name}\n${list.length} kelas, ${list.reduce((n, s) => n + s.enrolled, 0)} siswa`}
        >
          <Week items={list} {...week} />
          <Table
            columns={[
              { label: "Kelas", width: "12%" },
              { label: "Tingkat", width: "10%" },
              { label: "Mapel", width: "27%" },
              { label: "Jadwal", width: "29%" },
              { label: "Ruangan", width: "12%" },
              { label: "Siswa", width: "10%" },
            ]}
            rows={list.map((s) => [
              s.code,
              s.grade,
              s.subject,
              meetingText(s.meetings),
              s.room,
              `${s.enrolled}/${s.capacity}`,
            ])}
          />
        </Sheet>
      ),
    };
  }

  if (!isAdmin) return null;

  if (kind === "rekap") {
    const list = await listSections();
    return {
      name: "rekap-kelas-mapel",
      body: (
        <Sheet school={school} title="Rekap kelas mapel" sub={`${list.length} kelas`} landscape>
          <Table
            columns={[
              { label: "Kelas", width: "9%" },
              { label: "Tingkat", width: "8%" },
              { label: "Mapel", width: "23%" },
              { label: "Jadwal", width: "23%" },
              { label: "Guru", width: "20%" },
              { label: "Ruangan", width: "9%" },
              { label: "Terisi", width: "8%" },
            ]}
            rows={list.map((s) => [
              s.code,
              s.grade,
              s.subject,
              meetingText(s.meetings),
              s.teacher,
              s.room,
              `${s.enrolled}/${s.capacity}`,
            ])}
          />
        </Sheet>
      ),
    };
  }

  if (kind === "siswa") {
    const [list, codes] = await Promise.all([listStudents(eq(users.active, true)), codesByStudent()]);
    const classNames = [...new Set(list.map((s) => s.className ?? "Tanpa kelas"))];
    if (classNames.length === 0) return null;
    return {
      name: "pilihan-siswa",
      body: classNames.map((name) => {
        const members = list.filter((s) => (s.className ?? "Tanpa kelas") === name);
        return (
          <Sheet
            key={name}
            school={school}
            title={`Pilihan mapel kelas ${name}`}
            sub={`${members.length} siswa`}
          >
            <Table
              columns={[
                { label: "No.", width: "7%" },
                { label: "Nama", width: "36%" },
                { label: "No. induk", width: "15%" },
                { label: "Kelas mapel", width: "42%" },
              ]}
              rows={members.map((s, i) => [
                i + 1,
                s.name,
                s.idNumber,
                codes.get(s.id)?.join(", ") ?? "Belum memilih",
              ])}
            />
          </Sheet>
        );
      }),
    };
  }

  if (kind === "belum") {
    const list = await listStudents(and(eq(users.active, true), isNull(selections.studentId)));
    return {
      name: "belum-memilih",
      body: (
        <Sheet school={school} title="Siswa yang belum memilih mapel" sub={`${list.length} siswa`}>
          <Table
            columns={[
              { label: "No.", width: "8%" },
              { label: "Nama", width: "50%" },
              { label: "No. induk", width: "22%" },
              { label: "Kelas", width: "20%" },
            ]}
            rows={list.map((s, i) => [i + 1, s.name, s.idNumber, s.className])}
          />
        </Sheet>
      ),
    };
  }

  if (kind === "semua-kelas") {
    const list = await listSections();
    if (list.length === 0) return null;
    const pages: ReactElement[] = [];
    for (const section of list)
      pages.push(
        <RosterSheet key={section.id} school={school} section={section} rows={await roster(section.id)} />,
      );
    return { name: "daftar-semua-kelas", body: pages };
  }
  return null;
}

export async function GET(request: Request, { params }: { params: Promise<{ jenis: string }> }) {
  const user = await apiUser("admin", "guru", "siswa");
  if (!user) return Response.redirect(new URL("/masuk", request.url));
  const id = toId(new URL(request.url).searchParams.get("id"));
  const report = await build((await params).jenis, id, user);
  if (!report) return new Response("Laporan tidak ditemukan atau belum ada isinya.", { status: 404 });
  const pdf = await renderToBuffer(
    <Document title={report.name} author="PickSu3" language="id">
      {report.body}
    </Document>,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${report.name.replace(/[^\w.-]+/g, "-")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

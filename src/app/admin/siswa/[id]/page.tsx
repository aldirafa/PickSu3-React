import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Picker } from "@/components/picker";
import { Heading, Notice } from "@/components/ui";
import { getDb } from "@/db";
import { classes, sections, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings, listSections, listStudents, studentSections, subjectCatalog } from "@/lib/data";
import { toId } from "@/lib/ids";
import { getStudentWindow } from "@/lib/selection";
import { formatTime } from "@/lib/time";
import { PersonForm, ResetPassword } from "../person-form";

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole("admin");
  const id = toId((await params).id);
  const db = await getDb();
  const [[student], school, info, held, catalog, classList] = await Promise.all([
    listStudents(eq(users.id, id)),
    getSettings(),
    getStudentWindow(db, id),
    studentSections(id),
    subjectCatalog(),
    db.select().from(classes).orderBy(asc(classes.name)),
  ]);
  if (!student) notFound();
  const window = info?.window;
  const options = window ? await listSections(eq(sections.grade, window.targetGrade)) : [];
  const offered = new Set(options.map((s) => s.subjectId));
  return (
    <>
      <Heading title={student.name}>
        Kelas {student.className}, nomor induk {student.idNumber || "belum diisi"}.{" "}
        {student.savedAt
          ? `Terakhir disimpan ${formatTime(student.savedAt, school.utcOffset)}.`
          : "Belum memilih mapel."}
      </Heading>
      <section className="mb-12">
        <h2 className="mb-1 text-2xl">Atur pilihan mapel</h2>
        <p className="mb-4 max-w-[70ch] text-abu-600">
          Admin bisa mengubah kapan saja dan boleh melewati aturan jumlah mapel. Kuota dan bentrok tetap
          berlaku.
        </p>
        {window ? (
          <Picker
            subjects={catalog.subjects.filter((s) => offered.has(s.id))}
            groups={catalog.groups}
            sections={options}
            count={{ minSubjects: window.minSubjects, maxSubjects: window.maxSubjects }}
            held={held.map((s) => s.id)}
            days={school.days}
            periods={school.periods}
            draftKey={`picksu3-admin-${admin.id}-${id}`}
            studentId={id}
            pdfUrl={`/pdf/jadwal?id=${id}`}
          />
        ) : (
          <Notice>Buat dulu periode pemilihan untuk tingkat siswa ini.</Notice>
        )}
      </section>
      <section className="max-w-2xl space-y-4 border-t border-abu-300 pt-6">
        <h2 className="text-2xl">Data akun</h2>
        <PersonForm kind="siswa" person={student} classList={classList} />
        <ResetPassword id={id} name={student.name} />
      </section>
    </>
  );
}

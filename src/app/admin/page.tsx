import Link from "next/link";
import { Heading, Notice, Scroll, Seats, Swatch } from "@/components/ui";
import { getDb } from "@/db";
import { windows } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings, listSections, listStudents } from "@/lib/data";
import { formatTime } from "@/lib/time";

export default async function AdminHome() {
  await requireRole("admin");
  const db = await getDb();
  const [school, periods, students, sections] = await Promise.all([
    getSettings(),
    db.select().from(windows).orderBy(windows.classGrade),
    listStudents(),
    listSections(),
  ]);
  const now = new Date();
  const active = students.filter((s) => s.active);
  const busiest = sections
    .toSorted((a, b) => b.enrolled / b.capacity - a.enrolled / a.capacity || b.capacity - a.capacity)
    .slice(0, 10);
  const setup = [
    { done: sections.length > 0, href: "/admin/kelas", label: "Buat kelas mapel" },
    { done: students.length > 0, href: "/admin/siswa", label: "Impor siswa" },
    { done: periods.length > 0, href: "/admin/periode", label: "Buka periode pemilihan" },
  ].filter((step) => !step.done);

  return (
    <>
      <Heading title="Ringkasan" />
      {setup.length > 0 && (
        <div className="mb-8">
          <Notice>
            <p>Yang masih perlu disiapkan:</p>
            <ul className="mt-1 list-disc pl-5">
              {setup.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="tautan">
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </Notice>
        </div>
      )}
      <div className="space-y-8">
        {periods.map((p) => {
          const cohort = active.filter((s) => s.grade === p.classGrade);
          const done = cohort.filter((s) => s.savedAt).length;
          const share = cohort.length ? Math.round((done / cohort.length) * 100) : 0;
          return (
            <section key={p.id}>
              <h2 className="text-2xl">
                Kelas {p.classGrade} memilih untuk kelas {p.targetGrade}
              </h2>
              <p className="mt-1 text-abu-600">
                {now < p.opensAt
                  ? `Dibuka ${formatTime(p.opensAt, school.utcOffset)}`
                  : now < p.closesAt
                    ? `Sedang dibuka sampai ${formatTime(p.closesAt, school.utcOffset)}`
                    : `Ditutup ${formatTime(p.closesAt, school.utcOffset)}`}
              </p>
              <div aria-hidden className="mt-3 h-5 overflow-hidden rounded bg-abu-100">
                <div className="h-full bg-pulpen" style={{ width: `${share}%` }} />
              </div>
              <p className="mt-2">
                {done} dari {cohort.length} siswa sudah memilih.{" "}
                {done < cohort.length && (
                  <Link
                    href={`/admin/siswa?status=belum&tingkat=${encodeURIComponent(p.classGrade)}`}
                    className="tautan"
                  >
                    Lihat {cohort.length - done} yang belum
                  </Link>
                )}
              </p>
            </section>
          );
        })}
        {busiest.length > 0 && (
          <section>
            <h2 className="mb-2 text-2xl">Kelas paling terisi</h2>
            <Scroll>
              <table>
                <thead>
                  <tr>
                    <th>Kelas</th>
                    <th>Mapel</th>
                    <th>Guru</th>
                    <th>Terisi</th>
                  </tr>
                </thead>
                <tbody>
                  {busiest.map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap">
                        <Link href={`/admin/kelas/${s.id}`} className="tautan">
                          {s.code}
                        </Link>{" "}
                        <span className="text-sm text-abu-600">kelas {s.grade}</span>
                      </td>
                      <td>
                        <Swatch color={s.color} />
                        {s.subject}
                      </td>
                      <td>{s.teacher}</td>
                      <td>
                        <Seats {...s} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Scroll>
          </section>
        )}
      </div>
    </>
  );
}

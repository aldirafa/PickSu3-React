import Link from "next/link";
import { Heading, Notice, Scroll, Seats, Swatch } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { listSections } from "@/lib/data";
import { meetingText } from "@/lib/schedule";
import { SectionForm } from "./section-form";

export default async function SectionsPage() {
  await requireRole("admin");
  const list = await listSections();
  const grades = [...new Set(list.map((s) => s.grade))];
  return (
    <>
      <Heading
        title="Kelas mapel"
        aside={
          <a href="#baru" className="tombol">
            Tambah kelas
          </a>
        }
      >
        Satu mapel bisa punya beberapa kelas dengan guru, ruangan, dan jam berbeda. Bentrok guru dan ruangan
        diperiksa otomatis.
      </Heading>
      <div className="space-y-10">
        {list.length === 0 && <Notice>Belum ada kelas mapel.</Notice>}
        {grades.map((grade) => (
          <section key={grade}>
            <h2 className="mb-2 text-2xl">Untuk kelas {grade}</h2>
            <Scroll>
              <table>
                <thead>
                  <tr>
                    <th>Kelas</th>
                    <th>Mapel</th>
                    <th>Jadwal</th>
                    <th>Guru dan ruangan</th>
                    <th>Terisi</th>
                  </tr>
                </thead>
                <tbody>
                  {list
                    .filter((s) => s.grade === grade)
                    .map((s) => (
                      <tr key={s.id}>
                        <td>
                          <Link href={`/admin/kelas/${s.id}`} className="tautan">
                            {s.code}
                          </Link>
                        </td>
                        <td>
                          <Swatch color={s.color} />
                          {s.subject}
                        </td>
                        <td>{meetingText(s.meetings)}</td>
                        <td>
                          {s.teacher ?? "Belum ada guru"}
                          <div className="text-sm text-abu-600">{s.room ?? "Belum ada ruangan"}</div>
                        </td>
                        <td>
                          <Seats {...s} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </Scroll>
          </section>
        ))}
        <section id="baru" className="max-w-2xl scroll-mt-4 border-t border-abu-300 pt-6">
          <h2 className="mb-3 text-2xl">Kelas baru</h2>
          <SectionForm grades={grades} />
        </section>
      </div>
    </>
  );
}

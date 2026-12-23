import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Board } from "@/components/board";
import { Shell } from "@/components/shell";
import { Heading, Notice, Scroll, Seats, Swatch } from "@/components/ui";
import { sections } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings, listSections } from "@/lib/data";
import { meetingText } from "@/lib/schedule";

export const metadata: Metadata = { title: "Kelas saya" };

export default async function TeacherPage() {
  const user = await requireRole("guru");
  const [school, list] = await Promise.all([getSettings(), listSections(eq(sections.teacherId, user.id))]);
  return (
    <Shell nav={[]}>
      <Heading
        title="Kelas yang kamu ajar"
        aside={
          list.length > 0 && (
            <a href="/pdf/guru" className="tombol">
              Unduh ringkasan PDF
            </a>
          )
        }
      >
        {list.length} kelas, {list.reduce((sum, s) => sum + s.enrolled, 0)} siswa
      </Heading>
      {list.length === 0 ? (
        <Notice>Belum ada kelas atas namamu. Kurikulum yang mengatur pembagian kelas.</Notice>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <Scroll>
            <table>
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>Jadwal</th>
                  <th>Siswa</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/guru/kelas/${s.id}`} className="tautan whitespace-nowrap">
                        <Swatch color={s.color} />
                        {s.code}
                      </Link>
                      <div className="text-sm text-abu-600">Kelas {s.grade}</div>
                    </td>
                    <td>
                      {meetingText(s.meetings)}
                      <div className="text-sm text-abu-600">{s.room}</div>
                    </td>
                    <td>
                      <Seats {...s} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
          <Board
            items={list.map((s) => ({ ...s, note: `Kelas ${s.grade}, ${s.room ?? ""}` }))}
            days={school.days}
            periods={school.periods}
          />
        </div>
      )}
    </Shell>
  );
}

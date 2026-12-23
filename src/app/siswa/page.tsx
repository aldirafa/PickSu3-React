import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Board } from "@/components/board";
import { Picker } from "@/components/picker";
import { Shell } from "@/components/shell";
import { Heading, Notice } from "@/components/ui";
import { getDb } from "@/db";
import { sections } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings, listSections, studentSections, subjectCatalog } from "@/lib/data";
import { getStudentWindow } from "@/lib/selection";
import { formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Pilih mapel" };

export default async function StudentPage() {
  const user = await requireRole("siswa");
  const [school, info, held] = await Promise.all([
    getSettings(),
    getDb().then((db) => getStudentWindow(db, user.id)),
    studentSections(user.id),
  ]);
  const window = info?.window;
  const now = new Date();
  const time = (date: Date) => formatTime(date, school.utcOffset);

  if (window && now >= window.opensAt && now < window.closesAt) {
    const [catalog, options] = await Promise.all([
      subjectCatalog(),
      listSections(eq(sections.grade, window.targetGrade)),
    ]);
    const offered = new Set(options.map((s) => s.subjectId));
    const amount =
      window.minSubjects === window.maxSubjects
        ? window.minSubjects
        : `${window.minSubjects} sampai ${window.maxSubjects}`;
    return (
      <Shell nav={[]}>
        <Heading title={`Pilih mapel kelas ${window.targetGrade}`}>
          Pilih {amount} mapel. Kamu bisa mengganti pilihan sampai {time(window.closesAt)}.
        </Heading>
        <Picker
          subjects={catalog.subjects.filter((s) => offered.has(s.id))}
          groups={catalog.groups}
          sections={options}
          count={{ minSubjects: window.minSubjects, maxSubjects: window.maxSubjects }}
          held={held.map((s) => s.id)}
          days={school.days}
          periods={school.periods}
          draftKey={`picksu3-draf-${user.id}`}
          pdfUrl="/pdf/jadwal"
        />
      </Shell>
    );
  }

  return (
    <Shell nav={[]}>
      <Heading
        title="Jadwal mapel pilihan"
        aside={
          held.length > 0 && (
            <a className="tombol" href="/pdf/jadwal">
              Unduh jadwal PDF
            </a>
          )
        }
      />
      <div className="max-w-4xl space-y-6">
        <Notice>
          {!window
            ? `Belum ada periode pemilihan untuk kelas ${info?.classGrade ?? "kamu"}.`
            : now < window.opensAt
              ? `Pemilihan dibuka ${time(window.opensAt)}. Muat ulang halaman ini setelah waktunya tiba.`
              : `Pemilihan ditutup ${time(window.closesAt)}. Untuk perubahan, hubungi kurikulum.`}
        </Notice>
        {held.length > 0 ? (
          <Board items={held} days={school.days} periods={school.periods} />
        ) : (
          window &&
          now >= window.closesAt && <p>Kamu belum punya mapel pilihan. Kurikulum akan mengaturkannya.</p>
        )}
      </div>
    </Shell>
  );
}

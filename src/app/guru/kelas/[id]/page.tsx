import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { RosterTable } from "@/components/roster-table";
import { Shell } from "@/components/shell";
import { Heading } from "@/components/ui";
import { sections } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { listSections, roster } from "@/lib/data";
import { toId } from "@/lib/ids";
import { meetingText } from "@/lib/schedule";

export default async function RosterPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("guru");
  const id = toId((await params).id);
  const [section] = await listSections(and(eq(sections.id, id), eq(sections.teacherId, user.id)));
  if (!section) notFound();
  return (
    <Shell nav={[{ href: "/guru", label: "Semua kelas" }]}>
      <Heading
        title={`${section.code}, kelas ${section.grade}`}
        aside={
          <a href={`/pdf/kelas?id=${id}`} className="tombol">
            Unduh daftar siswa PDF
          </a>
        }
      >
        {section.subject}. {meetingText(section.meetings)}. {section.room}
      </Heading>
      <RosterTable rows={await roster(id)} />
    </Shell>
  );
}

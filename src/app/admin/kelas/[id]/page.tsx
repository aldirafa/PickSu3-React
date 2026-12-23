import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { RosterTable } from "@/components/roster-table";
import { Heading, Seats } from "@/components/ui";
import { sections } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { listSections, roster } from "@/lib/data";
import { toId } from "@/lib/ids";
import { SectionForm } from "../section-form";

export default async function SectionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const id = toId((await params).id);
  const [section] = await listSections(eq(sections.id, id));
  if (!section) notFound();
  return (
    <>
      <Heading
        title={`${section.code}, kelas ${section.grade}`}
        aside={
          <a href={`/pdf/kelas?id=${id}`} className="tombol">
            Unduh daftar siswa PDF
          </a>
        }
      >
        {section.subject}
      </Heading>
      <div className="grid gap-10 xl:grid-cols-2">
        <section>
          <h2 className="mb-2 flex items-center gap-4 text-2xl">
            Siswa{" "}
            <span className="font-sans text-base font-normal">
              <Seats {...section} />
            </span>
          </h2>
          <RosterTable rows={await roster(id)} linked />
        </section>
        <section className="space-y-4">
          <h2 className="text-2xl">Ubah kelas</h2>
          <SectionForm section={section} grades={[section.grade]} />
          <DeleteButton kind="kelasmapel" id={id} name={section.code} />
        </section>
      </div>
    </>
  );
}

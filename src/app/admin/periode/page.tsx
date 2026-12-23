import { ActionForm } from "@/components/action-form";
import { DeleteButton } from "@/components/delete-button";
import { Field, Heading, Notice } from "@/components/ui";
import { getDb } from "@/db";
import { classes, sections, windows } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { toLocalInput } from "@/lib/time";
import { saveWindow } from "../actions";

type Window = typeof windows.$inferSelect;

export default async function WindowsPage() {
  await requireRole("admin");
  const db = await getDb();
  const [school, list, home, target] = await Promise.all([
    getSettings(),
    db.select().from(windows).orderBy(windows.classGrade),
    db.selectDistinct({ grade: classes.grade }).from(classes).orderBy(classes.grade),
    db.selectDistinct({ grade: sections.grade }).from(sections).orderBy(sections.grade),
  ]);

  const form = (w?: Window) => (
    <ActionForm action={saveWindow} submit={w ? "Simpan periode" : "Tambah periode"} clearOnSuccess={!w}>
      {w && <input type="hidden" name="id" value={w.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Siswa kelas">
          <input name="classGrade" list="tingkat-siswa" defaultValue={w?.classGrade} required />
        </Field>
        <Field label="Memilih mapel untuk kelas">
          <input name="targetGrade" list="tingkat-mapel" defaultValue={w?.targetGrade} required />
        </Field>
        <Field label="Dibuka">
          <input
            name="opensAt"
            type="datetime-local"
            defaultValue={w && toLocalInput(w.opensAt, school.utcOffset)}
            required
          />
        </Field>
        <Field label="Ditutup">
          <input
            name="closesAt"
            type="datetime-local"
            defaultValue={w && toLocalInput(w.closesAt, school.utcOffset)}
            required
          />
        </Field>
        <Field label="Minimal mapel">
          <input
            name="minSubjects"
            type="number"
            min={1}
            max={20}
            defaultValue={w?.minSubjects ?? 4}
            required
          />
        </Field>
        <Field label="Maksimal mapel">
          <input
            name="maxSubjects"
            type="number"
            min={1}
            max={20}
            defaultValue={w?.maxSubjects ?? 5}
            required
          />
        </Field>
      </div>
    </ActionForm>
  );

  return (
    <>
      <Heading title="Periode pemilihan">
        Selama periode dibuka, siswa bebas mengganti pilihannya. Setelah ditutup, hanya admin yang bisa
        mengubah. Jam mengikuti zona waktu sekolah.
      </Heading>
      <datalist id="tingkat-siswa">
        {home.map((g) => (
          <option key={g.grade} value={g.grade} />
        ))}
      </datalist>
      <datalist id="tingkat-mapel">
        {target.map((g) => (
          <option key={g.grade} value={g.grade} />
        ))}
      </datalist>
      <div className="max-w-2xl space-y-10">
        {list.length === 0 && <Notice>Belum ada periode. Siswa belum bisa memilih.</Notice>}
        {list.map((w) => (
          <section key={w.id} className="space-y-3">
            <h2 className="text-2xl">Kelas {w.classGrade}</h2>
            {form(w)}
            <DeleteButton kind="periode" id={w.id} name={`periode kelas ${w.classGrade}`} />
          </section>
        ))}
        <section className="space-y-3 border-t border-abu-300 pt-6">
          <h2 className="text-2xl">Periode baru</h2>
          {form()}
        </section>
      </div>
    </>
  );
}

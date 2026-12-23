import { and, asc, eq } from "drizzle-orm";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import { getDb } from "@/db";
import { rooms, users } from "@/db/schema";
import { getSettings, type SectionRow, subjectCatalog } from "@/lib/data";
import { dayName } from "@/lib/schedule";
import { saveSection } from "../actions";

export async function SectionForm({ section, grades }: { section?: SectionRow; grades: string[] }) {
  const db = await getDb();
  const [school, { subjects }, teachers, roomList] = await Promise.all([
    getSettings(),
    subjectCatalog(),
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.role, "guru"), eq(users.active, true)))
      .orderBy(asc(users.name)),
    db.select().from(rooms).orderBy(asc(rooms.name)),
  ]);
  const periods = school.periods.map((_, i) => i + 1);
  return (
    <ActionForm action={saveSection} submit={section ? "Simpan kelas" : "Tambah kelas"}>
      {section && <input type="hidden" name="id" value={section.id} />}
      <datalist id="tingkat">
        {grades.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mapel">
          <select name="subjectId" defaultValue={section?.subjectId ?? ""} required>
            <option value="">Pilih mapel</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kode kelas">
          <input name="code" defaultValue={section?.code} placeholder="GEO1" required />
        </Field>
        <Field label="Untuk tingkat">
          <input name="grade" list="tingkat" defaultValue={section?.grade} placeholder="XI" required />
        </Field>
        <Field label="Kuota siswa">
          <input
            name="capacity"
            type="number"
            min={1}
            max={500}
            defaultValue={section?.capacity ?? 36}
            required
          />
        </Field>
        <Field label="Guru">
          <select name="teacherId" defaultValue={section?.teacherId ?? ""}>
            <option value="">Belum ditentukan</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ruangan">
          <select name="roomId" defaultValue={section?.roomId ?? ""}>
            <option value="">Belum ditentukan</option>
            {roomList.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 font-medium">Pertemuan tiap minggu</legend>
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => {
            const m = section?.meetings[i];
            return (
              <div key={i} className="grid grid-cols-[2fr_1fr_1fr] items-center gap-2">
                <select name={`day${i}`} defaultValue={m?.day ?? ""} aria-label={`Hari pertemuan ${i + 1}`}>
                  <option value="">Tidak ada</option>
                  {Array.from({ length: school.days }, (_, d) => d + 1).map((d) => (
                    <option key={d} value={d}>
                      {dayName(d)}
                    </option>
                  ))}
                </select>
                {(["from", "to"] as const).map((side) => (
                  <select
                    key={side}
                    name={`${side}${i}`}
                    defaultValue={m?.[side] ?? 1}
                    aria-label={`Jam ${side === "from" ? "mulai" : "selesai"} pertemuan ${i + 1}`}
                  >
                    {periods.map((p) => (
                      <option key={p} value={p}>
                        {side === "from" ? "Jam" : "sampai"} {p}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            );
          })}
        </div>
      </fieldset>
    </ActionForm>
  );
}

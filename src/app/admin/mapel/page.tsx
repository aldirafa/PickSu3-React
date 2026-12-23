import { ActionForm } from "@/components/action-form";
import { DeleteButton } from "@/components/delete-button";
import { Field, Heading, Swatch } from "@/components/ui";
import type { subjectGroups, subjects } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { COLORS } from "@/lib/colors";
import { subjectCatalog } from "@/lib/data";
import { saveGroup, saveSubject } from "../actions";

type Subject = typeof subjects.$inferSelect;
type Group = typeof subjectGroups.$inferSelect;

export default async function SubjectsPage() {
  await requireRole("admin");
  const { subjects, groups } = await subjectCatalog();

  const subjectForm = (s?: Subject) => (
    <ActionForm action={saveSubject} submit={s ? "Simpan mapel" : "Tambah mapel"} clearOnSuccess={!s}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama mapel">
          <input name="name" defaultValue={s?.name} required />
        </Field>
        <Field label="Kode" hint="Dipakai di kode kelas, misalnya GEO.">
          <input name="code" defaultValue={s?.code} maxLength={12} required />
        </Field>
        <Field label="Kelompok">
          <select name="groupId" defaultValue={s?.groupId ?? ""}>
            <option value="">Tanpa kelompok</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Warna di papan jadwal">
          <select name="color" defaultValue={s?.color}>
            {COLORS.map((c) => (
              <option key={c} value={c}>
                {c === "merahmuda" ? "merah muda" : c}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </ActionForm>
  );
  const groupForm = (g?: Group) => (
    <ActionForm action={saveGroup} submit={g ? "Simpan kelompok" : "Tambah kelompok"} clearOnSuccess={!g}>
      {g && <input type="hidden" name="id" value={g.id} />}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <Field label="Nama kelompok">
          <input name="name" defaultValue={g?.name} required />
        </Field>
        <Field label="Minimal diambil">
          <input name="minPick" type="number" min={0} max={20} defaultValue={g?.minPick ?? 0} />
        </Field>
        <Field label="Maksimal diambil">
          <input
            name="maxPick"
            type="number"
            min={0}
            max={20}
            defaultValue={g?.maxPick ?? ""}
            placeholder="Bebas"
          />
        </Field>
      </div>
    </ActionForm>
  );

  return (
    <>
      <Heading title="Mapel">Buka satu baris untuk mengubahnya.</Heading>
      <div className="max-w-3xl space-y-12">
        <section>
          <ul className="border-t border-abu-100">
            {subjects.map((s) => (
              <li key={s.id} className="border-b border-abu-100">
                <details>
                  <summary className="py-2.5">
                    <Swatch color={s.color} />
                    <span className="font-medium">{s.name}</span>{" "}
                    <span className="text-abu-600">
                      {s.code}, {groups.find((g) => g.id === s.groupId)?.name ?? "tanpa kelompok"}
                    </span>
                  </summary>
                  <div className="space-y-3 pt-2 pb-6">
                    {subjectForm(s)}
                    <DeleteButton kind="mapel" id={s.id} name={s.name} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 mb-3 text-2xl">Mapel baru</h2>
          {subjectForm()}
        </section>
        <section>
          <h2 className="text-2xl">Kelompok dan aturannya</h2>
          <p className="mt-1 mb-3 text-abu-600">
            Contoh: kelompok IPS dengan minimal 1 berarti setiap siswa wajib mengambil setidaknya satu mapel
            IPS.
          </p>
          <ul className="border-t border-abu-100">
            {groups.map((g) => (
              <li key={g.id} className="border-b border-abu-100">
                <details>
                  <summary className="py-2.5">
                    <span className="font-medium">{g.name}</span>{" "}
                    <span className="text-abu-600">
                      {g.minPick === 0 && g.maxPick === null
                        ? "bebas"
                        : `minimal ${g.minPick}${g.maxPick === null ? "" : `, maksimal ${g.maxPick}`}`}
                    </span>
                  </summary>
                  <div className="space-y-3 pt-2 pb-6">
                    {groupForm(g)}
                    <DeleteButton kind="kelompok" id={g.id} name={g.name} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <h3 className="mt-8 mb-3 text-xl">Kelompok baru</h3>
          {groupForm()}
        </section>
      </div>
    </>
  );
}

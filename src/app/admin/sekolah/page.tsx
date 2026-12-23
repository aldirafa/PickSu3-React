import { asc } from "drizzle-orm";
import { ActionForm } from "@/components/action-form";
import { DeleteButton } from "@/components/delete-button";
import { Field, Heading } from "@/components/ui";
import { getDb } from "@/db";
import { classes, rooms } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { clearSelections, saveNamed, saveSchool } from "../actions";
import { PeriodInputs } from "./period-inputs";

export default async function SchoolPage() {
  await requireRole("admin");
  const db = await getDb();
  const [school, classList, roomList] = await Promise.all([
    getSettings(),
    db.select().from(classes).orderBy(asc(classes.name)),
    db.select().from(rooms).orderBy(asc(rooms.name)),
  ]);
  return (
    <>
      <Heading title="Sekolah" />
      <div className="max-w-3xl space-y-12">
        <section>
          <h2 className="mb-3 text-2xl">Profil dan jam pelajaran</h2>
          <ActionForm action={saveSchool} submit="Simpan profil">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama sekolah">
                <input name="schoolName" defaultValue={school.schoolName} required />
              </Field>
              <Field label="Tahun ajaran">
                <input
                  name="academicYear"
                  defaultValue={school.academicYear}
                  placeholder="2027/2028"
                  required
                />
              </Field>
              <Field label="Alamat">
                <input name="address" defaultValue={school.address} />
              </Field>
              <Field label="Kota">
                <input name="city" defaultValue={school.city} />
              </Field>
              <Field label="Zona waktu">
                <select name="utcOffset" defaultValue={school.utcOffset}>
                  <option value={7}>WIB</option>
                  <option value={8}>WITA</option>
                  <option value={9}>WIT</option>
                </select>
              </Field>
              <Field label="Hari sekolah">
                <select name="days" defaultValue={school.days}>
                  <option value={5}>Senin sampai Jumat</option>
                  <option value={6}>Senin sampai Sabtu</option>
                </select>
              </Field>
              <Field
                label="Logo"
                hint="PNG atau JPG, maksimal 200 KB. Tampil di halaman masuk dan semua PDF."
              >
                <input
                  name="logo"
                  type="file"
                  accept="image/png,image/jpeg"
                  className="w-full rounded-md border border-abu-300 px-3 py-2"
                />
              </Field>
              {school.logo && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="removeLogo" className="size-4 accent-pulpen" />
                  Hapus logo sekarang
                </label>
              )}
            </div>
            <PeriodInputs periods={school.periods} />
          </ActionForm>
        </section>
        {(
          [
            ["kelas", "Kelas asal siswa", classList, "Tambah kelas"],
            ["ruangan", "Ruangan", roomList, "Tambah ruangan"],
          ] as const
        ).map(([kind, title, list, submit]) => (
          <section key={kind}>
            <h2 className="mb-3 text-2xl">{title}</h2>
            <ul className="mb-4 grid gap-x-8 border-t border-abu-100 sm:grid-cols-2">
              {list.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 border-b border-abu-100 py-2"
                >
                  <span className="pt-1">
                    {item.name}
                    {"grade" in item && <span className="text-abu-600"> tingkat {item.grade}</span>}
                  </span>
                  <DeleteButton kind={kind} id={item.id} name={item.name} />
                </li>
              ))}
            </ul>
            <ActionForm action={saveNamed} submit={submit} clearOnSuccess>
              <input type="hidden" name="kind" value={kind} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={kind === "kelas" ? "Nama kelas" : "Nama ruangan"}>
                  <input name="name" placeholder={kind === "kelas" ? "X-5" : "Lab Kimia"} required />
                </Field>
                {kind === "kelas" && (
                  <Field label="Tingkat">
                    <input name="grade" placeholder="X" required />
                  </Field>
                )}
              </div>
            </ActionForm>
          </section>
        ))}
        <section className="border-t-2 border-stempel pt-6">
          <h2 className="text-2xl">Mulai tahun ajaran baru</h2>
          <p className="mt-1 mb-4 text-abu-600">
            Menghapus pilihan mapel semua siswa. Akun, mapel, dan kelas tetap ada. Unduh semua laporan dulu,
            karena langkah ini tidak bisa dibatalkan.
          </p>
          <ActionForm
            action={clearSelections}
            submit="Kosongkan semua pilihan"
            clearOnSuccess
            className="max-w-sm space-y-4"
          >
            <Field label="Ketik KOSONGKAN">
              <input name="confirm" autoComplete="off" required />
            </Field>
          </ActionForm>
        </section>
      </div>
    </>
  );
}

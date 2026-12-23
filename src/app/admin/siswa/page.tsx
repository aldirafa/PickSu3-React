import { and, asc, eq, ilike, isNotNull, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field, Heading, Notice, Scroll } from "@/components/ui";
import { getDb } from "@/db";
import { classes, selections, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { codesByStudent, listStudents } from "@/lib/data";
import { toId } from "@/lib/ids";
import { importStudents } from "../actions";
import { PersonForm } from "./person-form";

const LIMIT = 200;

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireRole("admin");
  const query = await searchParams;
  const db = await getDb();
  const search = query.cari?.trim();
  const pattern = `%${search?.replace(/[\\%_]/g, "\\$&")}%`;
  const [classList, rows, codes] = await Promise.all([
    db.select().from(classes).orderBy(asc(classes.name)),
    listStudents(
      and(
        search ? or(ilike(users.name, pattern), ilike(users.idNumber, pattern)) : undefined,
        query.kelas ? eq(users.classId, toId(query.kelas)) : undefined,
        query.tingkat ? eq(classes.grade, query.tingkat) : undefined,
        query.status === "belum" ? and(isNull(selections.studentId), eq(users.active, true)) : undefined,
        query.status === "sudah" ? isNotNull(selections.studentId) : undefined,
      ),
    ),
    codesByStudent(),
  ]);
  return (
    <>
      <Heading
        title="Siswa"
        aside={
          <a href="#impor" className="tombol">
            Impor siswa
          </a>
        }
      >
        Buka nama siswa untuk mengatur pilihan mapel, mengubah data, atau mereset password.
      </Heading>
      <form className="mb-4 grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <Field label="Cari nama atau nomor induk">
          <input name="cari" type="search" defaultValue={search} />
        </Field>
        <Field label="Kelas">
          <select name="kelas" defaultValue={query.kelas ?? ""}>
            <option value="">Semua</option>
            {classList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pilihan mapel">
          <select name="status" defaultValue={query.status ?? ""}>
            <option value="">Semua</option>
            <option value="sudah">Sudah memilih</option>
            <option value="belum">Belum memilih</option>
          </select>
        </Field>
        {query.tingkat && <input type="hidden" name="tingkat" value={query.tingkat} />}
        <button type="submit" className="tombol">
          Tampilkan
        </button>
      </form>
      {rows.length === 0 ? (
        <Notice>Tidak ada siswa yang cocok.</Notice>
      ) : (
        <Scroll>
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Nomor induk</th>
                <th>Kelas</th>
                <th>Pilihan</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, LIMIT).map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link href={`/admin/siswa/${s.id}`} className="tautan">
                      {s.name}
                    </Link>
                    {!s.active && <span className="ml-2 text-sm text-abu-600">nonaktif</span>}
                  </td>
                  <td>{s.idNumber}</td>
                  <td>{s.className}</td>
                  <td>
                    {codes.get(s.id)?.join(", ") ?? <span className="text-abu-600">Belum memilih</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      )}
      {rows.length > LIMIT && (
        <p className="mt-3 text-abu-600">
          Menampilkan {LIMIT} dari {rows.length} siswa. Persempit dengan kelas atau pencarian.
        </p>
      )}
      <div className="mt-12 grid gap-12 border-t border-abu-300 pt-8 lg:grid-cols-2">
        <section id="impor" className="scroll-mt-4">
          <h2 className="mb-3 text-2xl">Impor dari Excel</h2>
          <ActionForm action={importStudents} submit="Impor siswa">
            <Field
              label="Tempel empat kolom: nomor induk, nama, kelas, L/P"
              hint="Salin langsung dari Excel atau Google Sheets. Nomor induk menjadi username. Siswa yang sudah terdaftar diperbarui nama dan kelasnya, passwordnya tetap."
            >
              <textarea name="rows" rows={7} placeholder={"270125\tNama Siswa\tX-1\tP"} required />
            </Field>
          </ActionForm>
        </section>
        <section>
          <h2 className="mb-3 text-2xl">Tambah satu siswa</h2>
          <PersonForm kind="siswa" classList={classList} />
        </section>
      </div>
    </>
  );
}

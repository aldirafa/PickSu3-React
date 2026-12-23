import { asc, eq } from "drizzle-orm";
import { Heading, Notice } from "@/components/ui";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { listSections } from "@/lib/data";
import { PersonForm, ResetPassword } from "../siswa/person-form";

export default async function TeachersPage() {
  await requireRole("admin");
  const db = await getDb();
  const [teachers, sections] = await Promise.all([
    db.select().from(users).where(eq(users.role, "guru")).orderBy(asc(users.name)),
    listSections(),
  ]);
  return (
    <>
      <Heading title="Guru">Buka satu baris untuk mengubah data atau mereset password.</Heading>
      <div className="max-w-3xl">
        {teachers.length === 0 && <Notice>Belum ada akun guru.</Notice>}
        <ul className="border-t border-abu-100">
          {teachers.map((t) => {
            const own = sections.filter((s) => s.teacherId === t.id);
            return (
              <li key={t.id} className="border-b border-abu-100">
                <details>
                  <summary className="py-2.5">
                    <span className="font-medium">{t.name}</span>{" "}
                    <span className="text-abu-600">
                      {own.map((s) => `${s.code} (${s.grade})`).join(", ") || "belum mengajar kelas pilihan"}
                      {t.active ? "" : ", nonaktif"}
                    </span>
                  </summary>
                  <div className="space-y-4 pt-2 pb-6">
                    <PersonForm kind="guru" person={t} />
                    <div className="flex flex-wrap gap-3">
                      <ResetPassword id={t.id} name={t.name} />
                      {own.length > 0 && (
                        <a href={`/pdf/guru?id=${t.id}`} className="tombol-tipis self-start">
                          Unduh ringkasan PDF
                        </a>
                      )}
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        <h2 className="mt-8 mb-3 text-2xl">Guru baru</h2>
        <PersonForm kind="guru" />
      </div>
    </>
  );
}

import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import type { classes } from "@/db/schema";
import { resetPassword, savePerson } from "../actions";

type Person = {
  id: number;
  name: string;
  username: string;
  idNumber: string;
  gender: string;
  active: boolean;
  classId: number | null;
};

export function PersonForm({
  kind,
  person,
  classList = [],
}: {
  kind: "siswa" | "guru";
  person?: Person;
  classList?: (typeof classes.$inferSelect)[];
}) {
  return (
    <ActionForm
      action={savePerson}
      submit={person ? "Simpan data" : `Tambah ${kind}`}
      clearOnSuccess={!person}
    >
      <input type="hidden" name="role" value={kind} />
      {person && <input type="hidden" name="id" value={person.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama">
          <input name="name" defaultValue={person?.name} required />
        </Field>
        <Field label="Username">
          <input name="username" defaultValue={person?.username} autoCapitalize="none" required />
        </Field>
        <Field label={kind === "siswa" ? "Nomor induk (NIS)" : "NIP atau kode guru"}>
          <input name="idNumber" defaultValue={person?.idNumber} />
        </Field>
        {kind === "siswa" && (
          <>
            <Field label="Kelas">
              <select name="classId" defaultValue={person?.classId ?? ""} required>
                <option value="">Pilih kelas</option>
                {classList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Jenis kelamin">
              <select name="gender" defaultValue={person?.gender}>
                <option value="">Tidak diisi</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </Field>
          </>
        )}
      </div>
      {person && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="active"
            defaultChecked={person.active}
            className="size-4 accent-pulpen"
          />
          Akun aktif
        </label>
      )}
    </ActionForm>
  );
}

export function ResetPassword({ id, name }: { id: number; name: string }) {
  return (
    <ActionForm
      action={resetPassword}
      submit="Reset password"
      compact
      className="space-y-2"
      confirm={`Reset password ${name}? Password lamanya langsung tidak berlaku.`}
    >
      <input type="hidden" name="id" value={id} />
    </ActionForm>
  );
}

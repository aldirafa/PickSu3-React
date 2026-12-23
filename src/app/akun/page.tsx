import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Shell } from "@/components/shell";
import { Field, Heading, Notice } from "@/components/ui";
import { getUser, homeOf } from "@/lib/auth";
import { changePassword } from "../actions";

export const metadata: Metadata = { title: "Akun" };

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect("/masuk");
  return (
    <Shell nav={user.mustChangePassword ? [] : [{ href: homeOf(user.role), label: "Kembali" }]}>
      <Heading title="Ganti password">
        {user.name}, username {user.username}
      </Heading>
      <div className="max-w-sm space-y-6">
        {user.mustChangePassword && <Notice>Ganti password awalmu dulu sebelum melanjutkan.</Notice>}
        <ActionForm action={changePassword} submit="Ganti password">
          <Field label="Password sekarang">
            <input name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="Password baru" hint="Minimal 8 karakter.">
            <input name="next" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <Field label="Ulangi password baru">
            <input name="repeat" type="password" autoComplete="new-password" required />
          </Field>
        </ActionForm>
      </div>
    </Shell>
  );
}

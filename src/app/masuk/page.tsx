import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { DemoBar, Logo } from "@/components/shell";
import { Field } from "@/components/ui";
import { getUser, homeOf } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { loginAction } from "../actions";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  const [user, school] = await Promise.all([getUser(), getSettings()]);
  if (user) redirect(homeOf(user.role));
  return (
    <>
      <DemoBar />
      <main className="mx-auto flex min-h-[85dvh] max-w-sm flex-col justify-center px-4 py-10">
        {school.logo ? (
          // biome-ignore lint/performance/noImgElement: data URL dari database
          <img src={school.logo} alt="" className="mb-4 size-16 object-contain" />
        ) : (
          <div className="mb-4">
            <Logo />
          </div>
        )}
        <h1 className="text-3xl">Pemilihan mapel {school.schoolName}</h1>
        <p className="mt-1 mb-6 text-abu-600">Tahun ajaran {school.academicYear}</p>
        <ActionForm action={loginAction} submit="Masuk">
          <Field label="Username" hint="Siswa memakai nomor induk (NIS).">
            <input name="username" autoComplete="username" autoCapitalize="none" required />
          </Field>
          <Field label="Password">
            <input name="password" type="password" autoComplete="current-password" required />
          </Field>
        </ActionForm>
        <p className="mt-6 text-sm text-abu-600">Lupa password? Minta admin kurikulum mereset akunmu.</p>
      </main>
    </>
  );
}

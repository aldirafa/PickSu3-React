import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { CONTACT_URL, isDemoSite } from "@/lib/demo";
import { NavLink } from "./nav-link";

export function Logo() {
  return (
    // biome-ignore lint/performance/noImgElement: SVG kecil, tidak perlu optimasi gambar
    <img src="/icon.svg" alt="" className="size-8" />
  );
}

export function DemoBar() {
  if (!isDemoSite()) return null;
  return (
    <p className="bg-stabilo px-4 py-2 text-center text-sm print:hidden">
      Ini situs demo berisi sekolah fiktif dan diisi ulang tiap malam. Jangan masukkan data asli.{" "}
      <a href={CONTACT_URL} className="font-semibold underline underline-offset-2">
        Pasang di sekolahmu
      </a>
    </p>
  );
}

export async function Shell({
  nav,
  children,
}: {
  nav: { href: string; label: string }[];
  children: ReactNode;
}) {
  const [school, user] = await Promise.all([getSettings(), getUser()]);
  return (
    <>
      <DemoBar />
      <header className="bg-tinta text-white print:hidden">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-3">
            {school.logo ? (
              // biome-ignore lint/performance/noImgElement: data URL dari database
              <img src={school.logo} alt="" className="size-9 rounded bg-white object-contain p-0.5" />
            ) : (
              <Logo />
            )}
            <span className="leading-tight">
              <span className="block font-judul text-lg font-semibold">{school.schoolName}</span>
              <span className="block text-sm text-abu-300">Pemilihan mapel {school.academicYear}</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/akun" className="hover:underline">
              {user?.name}
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded border border-white/40 px-3 py-1.5 hover:border-white">
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>
      <div
        className={`mx-auto max-w-[90rem] px-4 py-6 ${nav.length ? "lg:grid lg:grid-cols-[13rem_1fr] lg:gap-10" : ""}`}
      >
        {nav.length > 0 && (
          <nav
            aria-label="Menu utama"
            className="mb-6 flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0 print:hidden"
          >
            {nav.map((item) => (
              <NavLink key={item.href} {...item} />
            ))}
          </nav>
        )}
        <main className="min-w-0">{children}</main>
      </div>
    </>
  );
}

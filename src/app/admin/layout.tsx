import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin" };

const NAV = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/periode", label: "Periode" },
  { href: "/admin/siswa", label: "Siswa" },
  { href: "/admin/guru", label: "Guru" },
  { href: "/admin/mapel", label: "Mapel" },
  { href: "/admin/kelas", label: "Kelas mapel" },
  { href: "/admin/laporan", label: "Laporan" },
  { href: "/admin/sekolah", label: "Sekolah" },
  { href: "/admin/aktivitas", label: "Aktivitas" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole("admin");
  return <Shell nav={NAV}>{children}</Shell>;
}

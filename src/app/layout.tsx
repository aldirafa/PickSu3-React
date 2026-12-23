import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PickSu3", template: "%s | PickSu3" },
  icons: "/icon.svg",
  description:
    "Platform pemilihan mata pelajaran: siswa memilih, jadwal tersusun tanpa bentrok, kuota kelas terjaga.",
};
export const viewport: Viewport = { themeColor: "#16204f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

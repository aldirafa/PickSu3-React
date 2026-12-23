import { Heading } from "@/components/ui";
import { requireRole } from "@/lib/auth";

const REPORTS = [
  ["rekap", "Rekap kelas mapel", "Jadwal, guru, ruangan, dan jumlah siswa tiap kelas."],
  ["siswa", "Pilihan semua siswa", "Kode kelas yang diambil tiap siswa, dikelompokkan per kelas asal."],
  ["belum", "Siswa yang belum memilih", "Untuk ditindaklanjuti wali kelas sebelum periode ditutup."],
  [
    "semua-kelas",
    "Daftar siswa semua kelas mapel",
    "Satu halaman untuk tiap kelas, lengkap dengan kolom kehadiran.",
  ],
] as const;

export default async function ReportsPage() {
  await requireRole("admin");
  return (
    <>
      <Heading title="Laporan">
        Semua laporan berupa PDF dan memakai data saat ini. Daftar per kelas dan jadwal per siswa ada di
        halaman masing-masing.
      </Heading>
      <ul className="max-w-3xl border-t border-abu-100">
        {REPORTS.map(([slug, title, text]) => (
          <li
            key={slug}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-abu-100 py-4"
          >
            <div>
              <h2 className="text-xl">{title}</h2>
              <p className="text-abu-600">{text}</p>
            </div>
            <a href={`/pdf/${slug}`} className="tombol">
              Unduh PDF
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

import { redirect } from "next/navigation";
import { HeroBoard } from "@/components/hero-board";
import { DemoBar, Logo } from "@/components/shell";
import { getUser, homeOf } from "@/lib/auth";
import { CONTACT_URL, isDemoSite } from "@/lib/demo";
import { demoLogin } from "./actions";

const ROLES = [
  {
    role: "siswa",
    title: "Siswa",
    button: "Coba sebagai siswa",
    points: [
      "Memilih mapel sesuai aturan sekolah",
      "Melihat sisa kursi secara langsung",
      "Mengganti pilihan sampai batas waktu",
      "Mengunduh jadwal dalam PDF",
    ],
  },
  {
    role: "guru",
    title: "Guru",
    button: "Coba sebagai guru",
    points: [
      "Melihat jadwal mengajar seminggu",
      "Melihat siswa di tiap kelas",
      "Mencetak daftar nama dan daftar hadir",
      "Mencetak ringkasan semua kelasnya",
    ],
  },
  {
    role: "admin",
    title: "Admin",
    button: "Coba sebagai admin",
    points: [
      "Mengatur mapel, kelas, kuota, dan periode",
      "Mengimpor akun siswa dari Excel",
      "Memindahkan siswa dan mereset password",
      "Mencetak semua laporan dalam PDF",
    ],
  },
] as const;

const PROBLEMS = [
  [
    "Semua siswa masuk di menit yang sama",
    "Pilihan diproses berurutan per kelas. Kursi terakhir hanya jatuh ke satu siswa, dan kelas tidak pernah kelebihan isi.",
  ],
  [
    "Kelas incaran penuh, sisanya bentrok",
    "PickSu3 mencari susunan lain yang masih cocok. Kalau buntu, siswa ditawari mapel pengganti yang jadwalnya jalan.",
  ],
  [
    "Jaringan putus saat menyimpan",
    "Draf tersimpan di perangkat dan dikirim ulang otomatis. Pilihan yang sama tidak akan tercatat dua kali.",
  ],
  [
    "Siswa berubah pikiran",
    "Pilihan bisa diganti sampai batas waktu. Kursi lama baru dilepas setelah kursi baru pasti didapat.",
  ],
] as const;

export default async function Home() {
  const user = await getUser();
  if (!isDemoSite()) redirect(user ? homeOf(user.role) : "/masuk");
  return (
    <>
      <DemoBar />
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-5">
        <Logo />
        <span className="font-judul text-2xl font-semibold">PickSu3</span>
        <a href={CONTACT_URL} className="tautan ml-auto">
          Hubungi kami
        </a>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-6 pb-16 lg:grid-cols-[5fr_6fr]">
          <div>
            <h1 className="text-5xl leading-[1.05] sm:text-6xl">
              Siswa memilih mapel, jadwalnya tersusun sendiri.
            </h1>
            <p className="mt-5 max-w-[50ch] text-lg text-abu-600">
              PickSu3 mengurus pemilihan mapel untuk sekolah Kurikulum Merdeka, Cambridge, dan kurikulum lain
              dengan mapel pilihan. Kuota terjaga dan jadwal tidak bentrok, juga saat satu angkatan memilih
              bersamaan.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <form action={demoLogin}>
                <button type="submit" name="role" value="siswa" className="tombol text-lg">
                  Coba sebagai siswa
                </button>
              </form>
              <a href="#peran" className="tombol-tipis min-h-11 text-lg">
                Lihat sisi guru dan admin
              </a>
            </div>
          </div>
          <HeroBoard />
        </section>

        <section className="bg-tinta text-white">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="max-w-[24ch] text-4xl">Dirancang untuk hari paling ramai di kurikulum</h2>
            <dl className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
              {PROBLEMS.map(([problem, answer]) => (
                <div key={problem}>
                  <dt className="font-judul text-xl font-semibold text-stabilo">{problem}</dt>
                  <dd className="mt-1 max-w-[55ch] text-abu-100">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="peran" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-4xl">Masuk dan jelajahi</h2>
          <p className="mt-2 max-w-[60ch] text-lg text-abu-600">
            Tidak perlu mendaftar. Sekolah, guru, dan siswanya fiktif, jadi silakan ubah apa saja.
          </p>
          <div className="mt-8 grid gap-10 md:grid-cols-3">
            {ROLES.map((r) => (
              <form key={r.role} action={demoLogin} className="flex flex-col border-t-4 border-tinta pt-4">
                <h3 className="text-2xl">{r.title}</h3>
                <ul className="mt-3 mb-5 flex-1 list-disc space-y-1 pl-5">
                  {r.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <button type="submit" name="role" value={r.role} className="tombol self-start">
                  {r.button}
                </button>
              </form>
            ))}
          </div>
        </section>

        <section className="bg-abu-50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-12">
            <div>
              <h2 className="text-3xl">Ingin memakainya di sekolahmu?</h2>
              <p className="mt-2 max-w-[60ch] text-abu-600">
                PickSu3 dipasang terpisah untuk tiap sekolah dan kami bantu dari persiapan data sampai
                berjalan. Kebutuhan khusus bisa ditambahkan.
              </p>
            </div>
            <a href={CONTACT_URL} className="tombol">
              Hubungi kami
            </a>
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-abu-600">
        Gagasan Dr. Ida Rohayani, M.Pd. Dikembangkan bersama Aldian Hudaya.
      </footer>
    </>
  );
}

<img src="docs/gambar/judul.svg" width="100%" alt="PickSu3: siswa memilih mapel, jadwalnya tersusun sendiri. Untuk sekolah Kurikulum Merdeka, Cambridge, dan kurikulum lain.">

PickSu3 adalah platform pemilihan mapel untuk sekolah yang membolehkan siswa memilih pelajaran tahun berikutnya. Siswa memilih mapel, PickSu3 mencarikan kelas yang tidak bentrok dan masih ada kursinya.

**[Coba demonya](https://picksu3-react.vercel.app)** | [Pasang di sekolahmu](https://thesettlement.id/id/websites/picksu3) | [Panduan lengkap](https://github.com/aldirafa/PickSu3-React/wiki) | [Coba di komputer sendiri](#coba-di-komputer-sendiri)

<img src="docs/gambar/siswa.png" width="100%" alt="Halaman siswa: daftar mapel dengan sisa kursi di kiri, papan jadwal mingguan di kanan.">

## Masalah yang diselesaikan

| Yang biasa terjadi                           | Yang dilakukan PickSu3                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Satu angkatan memilih di menit yang sama     | Kursi dihitung di database, satu per satu. Kelas tidak bisa kelebihan isi.                |
| GEO1 dan SOS1 bentrok, lalu dua-duanya penuh | Mencari susunan kelas lain. Kalau buntu, menawarkan mapel pengganti yang jadwalnya jalan. |
| Jaringan putus saat menekan Simpan           | Draf tersimpan di perangkat dan dikirim ulang otomatis, tanpa tercatat dua kali.          |
| Siswa ingin ganti mapel setelah menyimpan    | Bisa sampai batas waktu. Kursi lama baru dilepas setelah kursi baru didapat.              |

Klaim itu diuji. `bun run war 700` menirukan 700 siswa yang berebut kelas dan masing-masing menekan Simpan dua kali, lalu memeriksa isi database: tidak ada kelas yang kelebihan isi, tidak ada hitungan yang meleset, dan tidak ada mapel yang tercatat dobel.

## Tiga peran

**Siswa** memilih mapel sesuai aturan sekolah, melihat sisa kursi secara langsung, dan mengunduh jadwalnya dalam PDF.

**Guru** melihat jadwal mengajarnya, membuka daftar siswa tiap kelas, serta mencetak daftar hadir dan ringkasan kelasnya.

**Admin** mengatur mapel, kelas, kuota, periode, dan aturan jumlah mapel. Admin juga mengimpor siswa dari Excel, memindahkan siswa, mereset password, dan mencetak semua laporan.

<img src="docs/gambar/admin.png" width="100%" alt="Ringkasan admin: jumlah siswa yang sudah memilih dan daftar kelas yang paling terisi.">

## Coba di komputer sendiri

Perlu [Bun](https://bun.sh) dan Node.js 22 atau lebih baru. Database tidak perlu disiapkan.

```bash
bun install
```

```bash
DEMO_MODE=1 bun run dev
```

Buka <http://localhost:3000>, lalu masuk sebagai siswa, guru, atau admin dengan satu klik. Isinya SMA Merpati Jingga, sekolah fiktif.

## Teknologi

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Drizzle ORM, dan Postgres (disarankan Neon). Tiap sekolah memakai database sendiri. Cara kerjanya dijelaskan di [Arsitektur](docs/wiki/Arsitektur.md), dan pemasangannya di [Instalasi sekolah](docs/wiki/Instalasi-Sekolah.md).

## Pemakaian dan lisensi

Kode ini terbuka untuk dilihat dan dinilai, tetapi bukan open source. Pemakaian di sekolah berbayar dan sudah termasuk bantuan pemasangan sampai berjalan. Kebutuhan khusus bisa ditambahkan per sekolah. [Hubungi kami](https://thesettlement.id/id/websites/picksu3), atau baca [LICENSE](LICENSE).

Gagasan Dr. Ida Rohayani, M.Pd. (Universitas Singaperbangsa Karawang). Dikembangkan bersama Aldian Hudaya (Asosiasi Profesi Pendidik dan Peneliti Sosiologi Indonesia).

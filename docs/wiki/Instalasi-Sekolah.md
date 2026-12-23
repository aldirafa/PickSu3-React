# Instalasi sekolah

Satu sekolah memakai satu database dan satu project Vercel. Pemakaian di sekolah memerlukan [perjanjian berbayar](../../LICENSE).

## Menyiapkan Vercel dan Neon

Langkah ini sama untuk sekolah dan situs demo. Neon bisa dibuat dari dalam Vercel, jadi tidak perlu mendaftar terpisah.

1. Di Vercel, buat project baru dari repo ini. Deploy pertama akan gagal karena database belum ada; itu wajar.
2. Buka tab **Storage** di project itu, pilih **Create Database**, lalu **Neon**.
3. Pilih region **Singapore**, beri nama, lalu sambungkan ke project untuk lingkungan **Production** saja. `DATABASE_URL` terisi otomatis.
4. Isi variabel lain sesuai bagian di bawah, lalu buka **Deployments** dan tekan **Redeploy**.

Struktur database dibuat dan diperbarui otomatis setiap deploy produksi.

## Situs demo

Di **Settings**, **Environment Variables**, tambahkan untuk Production:

- `DEMO_MODE` dengan isi `1`
- `CRON_SECRET` dengan teks acak, minimal 32 karakter

Setelah **Redeploy**, situs langsung berisi sekolah fiktif. Datanya diisi ulang tiap malam sekitar pukul 02.00 WIB. Pengisian ulang menolak berjalan di database yang bukan demo.

## Sekolah baru

**Jangan** isi `DEMO_MODE`, karena itu membuka tombol masuk tanpa password. Setelah deploy berhasil, salin `DATABASE_URL` dari Vercel dan buat akun admin dari komputer:

```bash
export DATABASE_URL="postgres://..."
```

```bash
bun run db:create-admin "SMA Contoh" "2027/2028"
```

Password admin tampil sekali di layar. Serahkan lewat jalur yang aman, lalu masuk dan ikuti [Panduan admin](Panduan-Admin.md).

## Sebelum hari pemilihan

- Uji beban di database **demo**, bukan database sekolah: `bun run war 700`. Perintah ini mengisi ulang database.
- Samakan region Vercel dan Neon. Bawaannya `sin1` (Singapura).
- Pastikan paket Neon cukup untuk lonjakan koneksi dan cadangan datanya aktif.

## Data pribadi siswa

Nama, nomor induk, dan pilihan mapel adalah data pribadi. Jangan simpan salinannya di repo, tangkapan layar, atau chat. Repo ini sudah mengabaikan berkas `.sql`, `.csv`, `.xlsx`, dan `.env`.

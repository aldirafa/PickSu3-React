# Arsitektur

| Bagian                               | Tempat                              |
| ------------------------------------ | ----------------------------------- |
| Struktur database                    | `src/db/schema.ts`                  |
| Bentrok, aturan, dan penyusun jadwal | `src/lib/schedule.ts`               |
| Penyimpanan pilihan                  | `src/lib/selection.ts`              |
| Layar pemilihan                      | `src/components/picker.tsx`         |
| Aksi admin                           | `src/app/admin/actions.ts`          |
| Laporan PDF                          | `src/lib/pdf.tsx` dan `src/app/pdf` |

## Menyimpan pilihan

`saveSelection` berjalan dalam satu transaksi:

1. Kunci baris siswa, supaya dua kiriman dari siswa yang sama bergantian.
2. Kalau ID kiriman sama dengan yang terakhir disimpan, jawab berhasil tanpa mengubah apa pun.
3. Kunci semua kelas yang terlibat, selalu dari ID terkecil, supaya transaksi tidak saling menunggu.
4. Periksa periode, tingkat, aturan, bentrok, dan kursi. Satu saja gagal, semuanya batal.
5. Pindahkan kursi dan catat aktivitas.

Kolom `sections.enrolled` punya aturan `enrolled <= capacity` di database, jadi kelebihan isi tetap ditolak walaupun kode punya bug.

## Menyusun jadwal

`arrange` mencoba kombinasi kelas mulai dari mapel dengan pilihan paling sedikit, dan membuang cabang begitu bentrok. Hasil yang paling sedikit mengubah pilihan sekarang didahulukan, lalu yang sisa kursinya paling longgar. Fungsi yang sama dipakai di browser dan di data demo; keputusan akhir selalu di server.

## Keamanan

- Password di-hash dengan scrypt. Sesi berupa token acak yang disimpan sebagai hash, dan langsung mati saat password direset.
- Peran diperiksa di setiap halaman, aksi, dan laporan.
- Percobaan masuk dibatasi 10 kali per username dan alamat IP.

## Pengujian

```bash
bun run test
```

Tanpa pengaturan, test memakai PGlite. Isi `TEST_DATABASE_URL` dengan Postgres kosong supaya rebutan kursi benar-benar paralel, seperti di CI.

"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-3xl">Halaman gagal dimuat</h1>
      <p className="mt-2 mb-6 text-abu-600">
        Server sedang sibuk atau jaringan terputus. Pilihan yang sudah tersimpan tetap aman.
      </p>
      <button type="button" className="tombol" onClick={reset}>
        Muat lagi
      </button>
    </main>
  );
}

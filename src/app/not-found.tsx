import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-3xl">Halaman ini tidak ada</h1>
      <p className="mt-2 mb-6 text-abu-600">Tautannya mungkin salah, atau datanya sudah dihapus.</p>
      <Link href="/" className="tombol">
        Ke halaman utama
      </Link>
    </main>
  );
}

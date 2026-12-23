import { openPostgres } from "../src/db";
import { DEMO_PASSWORD, seedDemo } from "../src/db/seed-demo";

const url = process.env.DATABASE_URL;
if (!url)
  throw new Error("Isi DATABASE_URL dulu. Untuk dev lokal tanpa database, cukup jalankan `bun run dev`.");
const { db, close } = await openPostgres(url, 1);
await seedDemo(db);
await close();
console.log(`Sekolah fiktif siap. Akun: admin, guru, siswa. Password: ${DEMO_PASSWORD}`);

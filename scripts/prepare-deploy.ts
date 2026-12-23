/** Dijalankan Vercel sebelum build produksi: perbarui struktur database, dan isi situs demo yang masih kosong. */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { openPostgres } from "../src/db";
import { settings } from "../src/db/schema";
import { seedDemo } from "../src/db/seed-demo";

// Preview tidak boleh mengubah struktur database yang sedang dipakai.
if (process.env.VERCEL_ENV === "production") {
  // Neon menyediakan alamat tanpa pooler, yang lebih cocok untuk migrasi.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url)
    throw new Error("DATABASE_URL belum ada. Sambungkan database Neon ke project ini, lalu deploy ulang.");
  const { db, close } = await openPostgres(url, 1);
  await migrate(db, { migrationsFolder: "drizzle" });
  console.log("Struktur database sudah terbaru.");
  if (process.env.DEMO_MODE === "1" && (await db.select().from(settings)).length === 0) {
    await seedDemo(db);
    console.log("Sekolah fiktif untuk demo sudah diisi.");
  }
  await close();
}

/** Langkah pertama instalasi sekolah: bun run db:create-admin "Nama Sekolah" "2027/2028" */
import { openPostgres } from "../src/db";
import { settings, users } from "../src/db/schema";
import { hashPassword, randomPassword } from "../src/lib/password";

const [schoolName, academicYear] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Isi DATABASE_URL dulu.");
if (!schoolName || !academicYear) throw new Error('Contoh: bun run db:create-admin "SMA Contoh" "2027/2028"');

const { db, close } = await openPostgres(url, 1);
const password = randomPassword();
const passwordHash = await hashPassword(password);
await db.transaction(async (tx) => {
  if ((await tx.select().from(settings)).length > 0)
    throw new Error("Sekolah di database ini sudah disiapkan.");
  await tx.insert(settings).values({
    schoolName,
    academicYear,
    periods: Array.from({ length: 10 }, () => ({ start: "", end: "" })),
  });
  await tx.insert(users).values({ role: "admin", username: "admin", name: "Admin Kurikulum", passwordHash });
});
await close();
console.log(`Username: admin\nPassword awal: ${password}\nPassword wajib diganti saat pertama masuk.`);

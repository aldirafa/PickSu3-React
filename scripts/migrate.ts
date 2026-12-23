import { migrate } from "drizzle-orm/node-postgres/migrator";
import { openPostgres } from "../src/db";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Isi DATABASE_URL dulu.");
const { db, close } = await openPostgres(url, 1);
await migrate(db, { migrationsFolder: "drizzle" });
await close();
console.log("Struktur database sudah terbaru.");

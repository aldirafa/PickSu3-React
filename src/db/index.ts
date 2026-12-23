import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
/** Koneksi biasa maupun transaksi. */
export type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

export async function openPostgres(url: string, max = 5) {
  const [{ drizzle }, { Pool }] = await Promise.all([import("drizzle-orm/node-postgres"), import("pg")]);
  const pool = new Pool({
    connectionString: url,
    max,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  });
  pool.on("error", (error) => console.error("Koneksi database terputus:", error.message));
  return { db: drizzle(pool, { schema }) as Db, close: () => pool.end() };
}

/** Postgres di dalam proses, untuk dev lokal dan test tanpa menginstal apa pun. */
export async function openPglite(dir?: string) {
  const [{ drizzle }, { migrate }, { PGlite }] = await Promise.all([
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
    import("@electric-sql/pglite"),
  ]);
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return { db: db as unknown as Db, close: () => client.close() };
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return (await openPostgres(url)).db;
  if (process.env.VERCEL) throw new Error("DATABASE_URL belum diisi.");
  if (!existsSync(".data")) mkdirSync(".data");
  const { db } = await openPglite(".data/pglite");
  if ((await db.select().from(schema.settings)).length === 0) {
    const { seedDemo } = await import("./seed-demo");
    await seedDemo(db);
  }
  return db;
}

const store = globalThis as typeof globalThis & { picksu3Db?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.picksu3Db ??= open().catch((error) => {
    store.picksu3Db = undefined;
    throw error;
  });
  return store.picksu3Db;
}

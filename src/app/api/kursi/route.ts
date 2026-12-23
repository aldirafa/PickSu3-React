import { getDb } from "@/db";
import { sections } from "@/db/schema";
import { apiUser } from "@/lib/auth";

type Seats = Record<number, [enrolled: number, capacity: number]>;
let cached: { at: number; seats: Promise<Seats> } | undefined;

async function load(): Promise<Seats> {
  const rows = await (await getDb())
    .select({ id: sections.id, enrolled: sections.enrolled, capacity: sections.capacity })
    .from(sections);
  return Object.fromEntries(rows.map((r) => [r.id, [r.enrolled, r.capacity]]));
}

/** Sisa kursi semua kelas. Hasilnya dipakai bersama selama 1,5 detik supaya ratusan layar tidak membebani database. */
export async function GET() {
  if (!(await apiUser("siswa", "admin"))) return Response.json({}, { status: 401 });
  if (!cached || Date.now() - cached.at > 1500) cached = { at: Date.now(), seats: load() };
  try {
    return Response.json(await cached.seats, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    cached = undefined;
    throw error;
  }
}

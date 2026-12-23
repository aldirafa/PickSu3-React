import { getDb } from "@/db";
import { seedDemo } from "@/db/seed-demo";
import { isDemoSite } from "@/lib/demo";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!isDemoSite() || !secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Tidak ditemukan", { status: 404 });
  await seedDemo(await getDb());
  return Response.json({ ok: true });
}

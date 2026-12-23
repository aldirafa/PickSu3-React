import { desc } from "drizzle-orm";
import { Heading, Scroll } from "@/components/ui";
import { getDb } from "@/db";
import { activity } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { formatTime } from "@/lib/time";

export default async function ActivityPage() {
  await requireRole("admin");
  const db = await getDb();
  const [school, rows] = await Promise.all([
    getSettings(),
    db.select().from(activity).orderBy(desc(activity.at), desc(activity.id)).limit(200),
  ]);
  return (
    <>
      <Heading title="Aktivitas">
        200 perubahan terakhir. Berguna saat ada siswa yang mempertanyakan jadwalnya.
      </Heading>
      <Scroll>
        <table>
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Oleh</th>
              <th>Perubahan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatTime(r.at, school.utcOffset)}</td>
                <td>{r.actor}</td>
                <td>{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </>
  );
}

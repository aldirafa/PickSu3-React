import Link from "next/link";
import type { roster } from "@/lib/data";
import { Notice, Scroll } from "./ui";

export function RosterTable({
  rows,
  linked,
}: {
  rows: Awaited<ReturnType<typeof roster>>;
  linked?: boolean;
}) {
  if (rows.length === 0) return <Notice>Belum ada siswa di kelas ini.</Notice>;
  return (
    <Scroll>
      <table>
        <thead>
          <tr>
            <th>No.</th>
            <th>Nama</th>
            <th>Nomor induk</th>
            <th>Kelas asal</th>
            <th>L/P</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td>
              <td>
                {linked ? (
                  <Link href={`/admin/siswa/${r.id}`} className="tautan">
                    {r.name}
                  </Link>
                ) : (
                  r.name
                )}
                {r.source === "admin" && <span className="ml-2 text-sm text-abu-600">diatur admin</span>}
              </td>
              <td>{r.idNumber}</td>
              <td>{r.className}</td>
              <td>{r.gender}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  );
}

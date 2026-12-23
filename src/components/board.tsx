import type { Period } from "@/db/schema";
import { colorVar } from "@/lib/colors";
import { dayName, type Meeting } from "@/lib/schedule";

export type BoardItem = {
  id: number;
  code: string;
  subject: string;
  color: string;
  meetings: Meeting[];
  note?: string;
  clash?: boolean;
};

/** Papan jadwal mingguan: kolom hari, baris jam pelajaran, kartu warna untuk tiap pertemuan. */
export function Board({ items, days, periods }: { items: BoardItem[]; days: number; periods: Period[] }) {
  const cells = Array.from({ length: days * periods.length }, (_, i) => ({
    day: (i % days) + 1,
    period: Math.floor(i / days) + 1,
  }));
  return (
    <div>
      <div
        aria-hidden
        className="grid gap-1 rounded-lg bg-abu-100 p-1.5 sm:p-2"
        style={{
          gridTemplateColumns: `minmax(1.6rem, auto) repeat(${days}, minmax(0, 1fr))`,
          gridTemplateRows: `auto repeat(${periods.length}, minmax(2.1rem, 1fr))`,
        }}
      >
        {Array.from({ length: days }, (_, i) => dayName(i + 1)).map((name, i) => (
          <div
            key={name}
            className="pb-1 text-center text-sm font-semibold"
            style={{ gridColumn: i + 2, gridRow: 1 }}
          >
            {name}
          </div>
        ))}
        {periods.map((p, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: urutan jam adalah identitasnya
            key={i}
            className="flex flex-col justify-center pr-1 text-right text-xs leading-tight text-abu-600 tabular-nums"
            style={{ gridColumn: 1, gridRow: i + 2 }}
          >
            <span className="font-semibold text-tinta">{i + 1}</span>
            {p.start && <span className="hidden sm:inline">{p.start}</span>}
          </div>
        ))}
        {cells.map(({ day, period }) => (
          <div
            key={`${day}-${period}`}
            className="rounded-sm bg-white"
            style={{ gridColumn: day + 1, gridRow: period + 1 }}
          />
        ))}
        {items.flatMap((item) =>
          item.meetings.map((m) => (
            <div
              key={`${item.id}-${m.day}-${m.from}`}
              className={`tempel z-10 overflow-hidden rounded-sm px-1 py-1 leading-tight sm:px-2 ${item.clash ? "opacity-85 outline-3 -outline-offset-3 outline-stempel" : ""}`}
              style={{
                gridColumn: m.day + 1,
                gridRow: `${m.from + 1} / ${m.to + 2}`,
                background: colorVar(item.color),
              }}
            >
              <div className="truncate font-judul text-sm font-semibold sm:text-base">{item.code}</div>
              {m.to > m.from && (
                <div className="hidden truncate text-xs sm:block">{item.note ?? item.subject}</div>
              )}
            </div>
          )),
        )}
      </div>
      <ul className="sr-only">
        {items.map((item) => (
          <li key={item.id}>
            {item.code}, {item.subject}:{" "}
            {item.meetings.map((m) => `${dayName(m.day)} jam ${m.from} sampai ${m.to}`).join(", ")}
            {item.clash ? " (bentrok)" : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

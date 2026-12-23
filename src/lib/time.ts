const ZONES: Record<number, { zone: string; label: string }> = {
  7: { zone: "Asia/Jakarta", label: "WIB" },
  8: { zone: "Asia/Makassar", label: "WITA" },
  9: { zone: "Asia/Jayapura", label: "WIT" },
};
const zoneOf = (offset: number) => ZONES[offset] ?? { zone: "Asia/Jakarta", label: "WIB" };

export function formatTime(date: Date, offset: number) {
  const { zone, label } = zoneOf(offset);
  const text = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
  }).format(date);
  return `${text} ${label}`;
}

export const formatDay = (date: Date, offset: number) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: zoneOf(offset).zone }).format(date);

/** Nilai untuk <input type="datetime-local"> dalam jam sekolah, bukan jam perangkat. */
export const toLocalInput = (date: Date, offset: number) =>
  new Date(date.getTime() + offset * 3_600_000).toISOString().slice(0, 16);
export const fromLocalInput = (value: string, offset: number) => new Date(`${value}:00+0${offset}:00`);

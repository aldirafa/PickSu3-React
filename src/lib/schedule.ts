/** Logika jadwal murni: dipakai browser (umpan balik langsung) dan server (keputusan akhir). */

export type Meeting = { day: number; from: number; to: number };

export type SectionInfo = {
  id: number;
  subjectId: number;
  code: string;
  capacity: number;
  enrolled: number;
  meetings: Meeting[];
};

export type SubjectInfo = { id: number; name: string; groupId: number | null };
export type GroupRule = { id: number; name: string; minPick: number; maxPick: number | null };
export type CountRule = { minSubjects: number; maxSubjects: number };

export const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const dayName = (day: number) => DAY_NAMES[day - 1] ?? `Hari ${day}`;

export function meetingText(meetings: Meeting[]) {
  return [...meetings]
    .sort((a, b) => a.day - b.day || a.from - b.from)
    .map((m) => `${dayName(m.day)} jam ${m.from === m.to ? m.from : `${m.from}–${m.to}`}`)
    .join(", ");
}

export function overlaps(a: Meeting[], b: Meeting[]) {
  return a.some((x) => b.some((y) => x.day === y.day && x.from <= y.to && y.from <= x.to));
}

export function findConflicts<T extends { meetings: Meeting[] }>(items: T[]): [T, T][] {
  return items.flatMap((a, i) =>
    items.slice(i + 1).flatMap((b) => (overlaps(a.meetings, b.meetings) ? [[a, b] as [T, T]] : [])),
  );
}

/** Pelanggaran aturan jumlah dan kelompok, dalam kalimat yang bisa langsung ditampilkan. */
export function ruleProblems(picked: SubjectInfo[], count: CountRule, groups: GroupRule[]): string[] {
  const problems: string[] = [];
  if (picked.length < count.minSubjects)
    problems.push(`Pilih ${count.minSubjects - picked.length} mapel lagi (minimal ${count.minSubjects}).`);
  if (picked.length > count.maxSubjects)
    problems.push(`Kurangi ${picked.length - count.maxSubjects} mapel (maksimal ${count.maxSubjects}).`);
  for (const group of groups) {
    const n = picked.filter((s) => s.groupId === group.id).length;
    if (n < group.minPick) problems.push(`Pilih minimal ${group.minPick} mapel dari kelompok ${group.name}.`);
    if (group.maxPick !== null && n > group.maxPick)
      problems.push(`Pilih maksimal ${group.maxPick} mapel dari kelompok ${group.name}.`);
  }
  return problems;
}

type ArrangeOptions = {
  /** Kelas yang kursinya sudah milik siswa ini, jadi tetap boleh walau penuh. */
  owned?: ReadonlySet<number>;
  /** Kelas yang sedang dipilih; susunan yang paling sedikit mengubahnya didahulukan. */
  prefer?: ReadonlySet<number>;
  limit?: number;
};

const MAX_STEPS = 20_000;

/** Cari susunan kelas tanpa bentrok dan masih ada kursinya, satu kelas untuk tiap mapel. */
export function arrange<T extends SectionInfo>(
  subjectIds: number[],
  sections: T[],
  { owned = new Set(), prefer = new Set(), limit = 3 }: ArrangeOptions = {},
): T[][] {
  const free = (s: T) => s.capacity - s.enrolled;
  const candidates = subjectIds
    .map((id) =>
      sections
        .filter((s) => s.subjectId === id && (free(s) > 0 || owned.has(s.id)))
        .sort((a, b) => Number(prefer.has(b.id)) - Number(prefer.has(a.id)) || free(b) - free(a)),
    )
    .sort((a, b) => a.length - b.length);
  if (candidates.length === 0 || candidates[0]?.length === 0) return [];

  const found: T[][] = [];
  let steps = 0;
  const walk = (depth: number, chosen: T[]) => {
    if (++steps > MAX_STEPS) return;
    const options = candidates[depth];
    if (!options) {
      found.push(chosen);
      return;
    }
    for (const option of options)
      if (!chosen.some((c) => overlaps(c.meetings, option.meetings))) walk(depth + 1, [...chosen, option]);
  };
  walk(0, []);

  const changes = (combo: T[]) => combo.filter((s) => !prefer.has(s.id)).length;
  const tightest = (combo: T[]) =>
    Math.min(...combo.map((s) => (owned.has(s.id) ? Number.POSITIVE_INFINITY : free(s))));
  return found
    .map((combo) => ({ combo, changes: changes(combo), room: tightest(combo) }))
    .sort((a, b) => a.changes - b.changes || (b.room === a.room ? 0 : b.room - a.room))
    .slice(0, limit)
    .map(({ combo }) => combo);
}

export type Swap = { drop: number; add: number };

/** Kalau semua susunan buntu: tukar satu mapel mana supaya ada jadwal yang jalan? */
export function suggestSwaps(
  subjectIds: number[],
  subjects: SubjectInfo[],
  sections: SectionInfo[],
  rules: { count: CountRule; groups: GroupRule[] },
  owned: ReadonlySet<number> = new Set(),
  limit = 3,
): Swap[] {
  const result: Swap[] = [];
  const byId = new Map(subjects.map((s) => [s.id, s]));
  for (const drop of subjectIds)
    for (const { id: add } of subjects) {
      if (subjectIds.includes(add)) continue;
      const next = subjectIds.map((id) => (id === drop ? add : id));
      const picked = next.flatMap((id) => byId.get(id) ?? []);
      if (ruleProblems(picked, rules.count, rules.groups).length > 0) continue;
      if (arrange(next, sections, { owned, limit: 1 }).length === 0) continue;
      result.push({ drop, add });
      if (result.length === limit) return result;
    }
  return result;
}

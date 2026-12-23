import { describe, expect, test } from "bun:test";
import {
  arrange,
  findConflicts,
  meetingText,
  overlaps,
  ruleProblems,
  type SectionInfo,
  suggestSwaps,
} from "@/lib/schedule";

const m = (day: number, from: number, to: number) => ({ day, from, to });
const section = (
  id: number,
  subjectId: number,
  meetings: SectionInfo["meetings"],
  enrolled = 0,
): SectionInfo => ({
  id,
  subjectId,
  code: `S${id}`,
  capacity: 10,
  enrolled,
  meetings,
});

describe("bentrok", () => {
  test("kasus lama: Rabu 10-11 lawan Rabu 9-11 terdeteksi", () => {
    expect(overlaps([m(3, 10, 11), m(2, 8, 10)], [m(1, 9, 10), m(3, 9, 11)])).toBe(true);
  });
  test("jam bersambung atau hari beda tidak bentrok", () => {
    expect(overlaps([m(1, 1, 2)], [m(1, 3, 4)])).toBe(false);
    expect(overlaps([m(1, 1, 2)], [m(2, 1, 2)])).toBe(false);
  });
  test("menyebut semua pasangan yang bentrok", () => {
    const list = [section(1, 1, [m(1, 1, 3)]), section(2, 2, [m(1, 3, 4)]), section(3, 3, [m(1, 4, 5)])];
    expect(findConflicts(list).map(([a, b]) => [a.id, b.id])).toEqual([
      [1, 2],
      [2, 3],
    ]);
  });
});

describe("arrange", () => {
  const sections = [
    section(1, 1, [m(1, 1, 2)], 10),
    section(2, 1, [m(2, 1, 2)], 5),
    section(3, 2, [m(1, 1, 2)]),
    section(4, 2, [m(2, 1, 2)]),
  ];
  test("melewati kelas penuh dan kelas bentrok", () => {
    expect(arrange([1, 2], sections).map((c) => c.map((s) => s.id).sort())).toEqual([[2, 3]]);
  });
  test("kursi milik sendiri tetap boleh walau kelasnya penuh", () => {
    const [best] = arrange([1, 2], sections, { owned: new Set([1]), prefer: new Set([1]) });
    expect(best?.map((s) => s.id).sort()).toEqual([1, 4]);
  });
  test("kosong kalau semua kelas satu mapel penuh", () => {
    expect(arrange([1], [section(1, 1, [m(1, 1, 1)], 10)])).toEqual([]);
  });
  test("tetap cepat untuk pilihan yang banyak", () => {
    const many = Array.from({ length: 80 }, (_, i) =>
      section(i, i % 8, [m((i % 5) + 1, (i % 10) + 1, (i % 10) + 2)]),
    );
    const start = performance.now();
    arrange([0, 1, 2, 3, 4, 5, 6, 7], many);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

test("suggestSwaps menawarkan mapel pengganti yang jadwalnya jalan", () => {
  const sections = [section(1, 1, [m(1, 1, 2)]), section(2, 2, [m(1, 1, 2)]), section(3, 3, [m(2, 1, 2)])];
  const subjects = [1, 2, 3].map((id) => ({ id, name: `M${id}`, groupId: null }));
  const rules = { count: { minSubjects: 2, maxSubjects: 2 }, groups: [] };
  expect(suggestSwaps([1, 2], subjects, sections, rules)).toEqual([
    { drop: 1, add: 3 },
    { drop: 2, add: 3 },
  ]);
});

test("ruleProblems memeriksa jumlah dan kelompok", () => {
  const groups = [{ id: 1, name: "IPS", minPick: 1, maxPick: 1 }];
  const pick = (groupId: number | null) => ({ id: Math.random(), name: "", groupId });
  const count = { minSubjects: 2, maxSubjects: 2 };
  expect(ruleProblems([pick(1), pick(null)], count, groups)).toEqual([]);
  expect(ruleProblems([pick(null)], count, groups)).toHaveLength(2);
  expect(ruleProblems([pick(1), pick(1), pick(1)], count, groups)).toHaveLength(2);
});

test("meetingText mengurutkan hari", () => {
  expect(meetingText([m(3, 1, 1), m(1, 4, 5)])).toBe("Senin jam 4–5, Rabu jam 1");
});

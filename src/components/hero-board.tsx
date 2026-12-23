"use client";

import { useState } from "react";
import { colorVar } from "@/lib/colors";
import { arrange, type SectionInfo } from "@/lib/schedule";
import { Board } from "./board";

const SUBJECTS = [
  { id: 1, code: "GEO", name: "Geografi", color: "cokelat", blocks: [0, 3] },
  { id: 2, code: "SOS", name: "Sosiologi", color: "jingga", blocks: [0, 2] },
  { id: 3, code: "EKO", name: "Ekonomi", color: "kuning", blocks: [1, 3] },
  { id: 4, code: "BIO", name: "Biologi", color: "hijau", blocks: [2, 4] },
  { id: 5, code: "JEP", name: "Bahasa Jepang", color: "merahmuda", blocks: [4, 0] },
  { id: 6, code: "MTKL", name: "Matematika Lanjut", color: "ungu", blocks: [1, 2] },
  { id: 7, code: "FIS", name: "Fisika", color: "biru", blocks: [3, 1] },
];
const BLOCKS = [
  [
    { day: 1, from: 1, to: 3 },
    { day: 3, from: 1, to: 2 },
  ],
  [
    { day: 1, from: 4, to: 5 },
    { day: 4, from: 1, to: 3 },
  ],
  [
    { day: 2, from: 1, to: 3 },
    { day: 4, from: 4, to: 5 },
  ],
  [
    { day: 2, from: 4, to: 6 },
    { day: 5, from: 1, to: 2 },
  ],
  [
    { day: 3, from: 3, to: 5 },
    { day: 5, from: 3, to: 5 },
  ],
];
const SECTIONS: SectionInfo[] = SUBJECTS.flatMap((s) =>
  s.blocks.map((b, i) => ({
    id: s.id * 10 + i,
    subjectId: s.id,
    code: `${s.code}${i + 1}`,
    capacity: 36,
    enrolled: 20 + i,
    meetings: BLOCKS[b] ?? [],
  })),
);
const PERIODS = Array.from({ length: 6 }, () => ({ start: "", end: "" }));

/** Penyusun jadwal yang sama dengan di aplikasi, memakai tujuh mapel contoh. */
export function HeroBoard() {
  const [ids, setIds] = useState([1, 2, 3]);
  const [combo] = arrange(ids, SECTIONS, { limit: 1 });
  const toggle = (id: number) =>
    setIds((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
  return (
    <div>
      <fieldset className="mb-3 flex flex-wrap gap-2">
        <legend className="mb-2 font-medium">Pilih mapelnya, papan akan menyusun kelasnya:</legend>
        {SUBJECTS.map((s) => {
          const active = ids.includes(s.id);
          return (
            <label
              key={s.id}
              className="cursor-pointer rounded border-2 px-3 py-1.5 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pulpen"
              style={{ background: active ? colorVar(s.color) : "white", borderColor: colorVar(s.color) }}
            >
              <input type="checkbox" className="sr-only" checked={active} onChange={() => toggle(s.id)} />
              {s.name}
            </label>
          );
        })}
      </fieldset>
      <Board
        days={5}
        periods={PERIODS}
        items={(combo ?? []).map((s) => {
          const subject = SUBJECTS.find((x) => x.id === s.subjectId);
          return { ...s, subject: subject?.name ?? "", color: subject?.color ?? "" };
        })}
      />
      <p aria-live="polite" className="mt-3 min-h-6 font-medium">
        {ids.length === 0
          ? "Papan masih kosong."
          : combo
            ? `${ids.length} mapel, tidak ada yang bentrok.`
            : "Kombinasi ini tidak punya jadwal yang cocok. Lepas satu mapel."}
      </p>
    </div>
  );
}

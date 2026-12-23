"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Period } from "@/db/schema";
import {
  arrange,
  type CountRule,
  findConflicts,
  type GroupRule,
  meetingText,
  overlaps,
  ruleProblems,
  type SectionInfo,
  type SubjectInfo,
  suggestSwaps,
} from "@/lib/schedule";
import { Board } from "./board";
import { Notice, Swatch } from "./ui";

export type PickerSubject = SubjectInfo & { color: string };
export type PickerSection = SectionInfo & { teacher: string | null; room: string | null };
type Props = {
  subjects: PickerSubject[];
  sections: PickerSection[];
  groups: GroupRule[];
  count: CountRule;
  held: number[];
  days: number;
  periods: Period[];
  /** Kunci draf di browser; berbeda untuk tiap siswa. */
  draftKey: string;
  /** Diisi kalau admin yang mengatur pilihan siswa ini. */
  studentId?: number;
  pdfUrl: string;
};
type Status = { tone: "beres" | "salah" | "awas"; text: string; retry?: boolean } | null;

const RETRY_DELAYS = [1000, 2000, 4000, 8000, 15000];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));

export function Picker(props: Props) {
  const { subjects, groups, count, days, periods, draftKey, studentId, pdfUrl } = props;
  const [seats, setSeats] = useState<Record<number, [number, number]>>({});
  const [held, setHeld] = useState(props.held);
  /** mapel -> kelas yang dipilih; null berarti belum ada kelas yang cocok. */
  const [plan, setPlan] = useState<Map<number, number | null>>(
    () => new Map(props.sections.filter((s) => props.held.includes(s.id)).map((s) => [s.subjectId, s.id])),
  );
  const [status, setStatus] = useState<Status>(null);
  const [saving, setSaving] = useState(false);
  /** Satu ID untuk satu susunan: mengirim ulang susunan yang sama aman, seberapa pun sering. */
  const request = useRef<{ key: string; id: string } | null>(null);
  const isAdmin = studentId !== undefined;

  const sections = useMemo(
    () =>
      props.sections.map((s) => {
        const live = seats[s.id];
        return live ? { ...s, enrolled: live[0], capacity: live[1] } : s;
      }),
    [props.sections, seats],
  );
  const owned = useMemo(() => new Set(held), [held]);
  const subjectIds = [...plan.keys()];
  const chosen = sections.filter((s) => plan.get(s.subjectId) === s.id);
  const chosenIds = chosen.map((s) => s.id);
  const conflicts = findConflicts(chosen);
  const clashing = new Set(conflicts.flat().map((s) => s.id));
  const picked = subjects.filter((s) => plan.has(s.id));
  const problems = isAdmin ? [] : ruleProblems(picked, count, groups);
  const missing = picked.filter((s) => !plan.get(s.id));
  const taken = chosen.filter((s) => s.enrolled >= s.capacity && !owned.has(s.id));
  const dirty = !sameSet(chosenIds, held) || missing.length > 0;
  const nameOf = (id: number) => subjects.find((s) => s.id === id)?.name ?? "";

  const refreshSeats = useCallback(async () => {
    try {
      const res = await fetch("/api/kursi", { cache: "no-store" });
      if (!res.ok) return null;
      const next = (await res.json()) as Record<number, [number, number]>;
      setSeats(next);
      return next;
    } catch {
      return null; // Angka lama tetap dipakai; server yang memutuskan saat menyimpan.
    }
  }, []);

  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && refreshSeats();
    tick();
    const timer = setInterval(tick, 4000 + Math.random() * 2000);
    return () => clearInterval(timer);
  }, [refreshSeats]);

  // Draf bertahan kalau halaman tertutup atau baterai habis sebelum sempat menyimpan.
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya dibaca sekali saat halaman dibuka
  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? "null") as [number, number | null][] | null;
      if (!draft) return;
      const valid = draft.filter(
        ([subject, section]) =>
          subjects.some((s) => s.id === subject) &&
          (section === null || props.sections.some((s) => s.id === section && s.subjectId === subject)),
      );
      if (valid.length === 0) return;
      setPlan(new Map(valid));
      setStatus({ tone: "awas", text: "Ini draf terakhirmu yang belum tersimpan." });
    } catch {
      localStorage.removeItem(draftKey);
    }
  }, []);
  useEffect(() => {
    if (dirty) localStorage.setItem(draftKey, JSON.stringify([...plan]));
    else localStorage.removeItem(draftKey);
  }, [plan, dirty, draftKey]);

  function change(next: Map<number, number | null>) {
    setPlan(next);
    setStatus(null);
  }

  /** Susun ulang untuk daftar mapel ini, dengan perubahan sesedikit mungkin. */
  function planFor(ids: number[], from = sections) {
    const [best] = arrange(ids, from, { owned, prefer: new Set(chosenIds), limit: 1 });
    const next = new Map<number, number | null>();
    for (const id of ids)
      next.set(id, best?.find((s) => s.subjectId === id)?.id ?? (best ? null : (plan.get(id) ?? null)));
    return { next, found: Boolean(best) };
  }

  function toggle(id: number) {
    if (plan.has(id)) {
      const next = new Map(plan);
      next.delete(id);
      return change(next);
    }
    const { next } = planFor([...subjectIds, id]);
    change(next);
  }

  async function save() {
    const key = [...chosenIds].sort((a, b) => a - b).join();
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    const body = JSON.stringify({ requestId: request.current.id, sectionIds: chosenIds, studentId });
    setSaving(true);
    try {
      for (let attempt = 0; ; attempt++) {
        let res: Response | null = null;
        try {
          res = await fetch("/api/pilihan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            signal: AbortSignal.timeout(20_000),
          });
        } catch {}
        if (!res || res.status >= 500) {
          const delay = RETRY_DELAYS[attempt];
          if (delay === undefined) {
            setStatus({
              tone: "salah",
              text: "Belum tersimpan: jaringan masih terputus. Drafmu aman di perangkat ini.",
              retry: true,
            });
            return;
          }
          setStatus({
            tone: "awas",
            text: `Jaringan terputus. Mencoba lagi otomatis (${attempt + 1} dari ${RETRY_DELAYS.length})…`,
          });
          await wait(delay);
          continue;
        }
        const result = (await res.json()) as {
          ok?: boolean;
          code?: string;
          message?: string;
          full?: number[];
        };
        if (result.ok) {
          setHeld(chosenIds);
          request.current = null;
          setStatus({ tone: "beres", text: "Pilihan tersimpan dan kursinya sudah jadi milikmu." });
          refreshSeats();
          return;
        }
        if (result.code === "penuh") return await recover(result.message ?? "", result.full ?? []);
        setStatus({ tone: "salah", text: result.message ?? "Belum tersimpan. Coba lagi." });
        return;
      }
    } finally {
      setSaving(false);
    }
  }

  /** Kelas keburu penuh: langsung carikan susunan lain, tapi siswa yang memutuskan. */
  async function recover(message: string, full: number[]) {
    const live = await refreshSeats();
    // Jawaban server lebih baru daripada angka kursi yang mungkin masih tersimpan sementara.
    const fresh = sections.map((s) => {
      const [enrolled, capacity] = live?.[s.id] ?? [s.enrolled, s.capacity];
      return full.includes(s.id) ? { ...s, capacity, enrolled: capacity } : { ...s, capacity, enrolled };
    });
    setSeats(Object.fromEntries(fresh.map((s) => [s.id, [s.enrolled, s.capacity]])));
    const { next, found } = planFor(subjectIds, fresh);
    if (!found) return setStatus(null); // Panel "belum ada susunan" menawarkan jalan keluarnya.
    setPlan(next);
    setStatus({
      tone: "awas",
      text: `${message} Jadwal penggantinya sudah disusun di papan. Periksa, lalu simpan.`,
    });
  }

  const blocked =
    saving || !dirty || problems.length > 0 || missing.length > 0 || conflicts.length > 0 || taken.length > 0;
  const stuck = missing.length > 0 || taken.length > 0 || conflicts.length > 0;
  const alternative = stuck ? planFor(subjectIds) : null;
  const swaps =
    stuck && !alternative?.found && !isAdmin
      ? suggestSwaps(subjectIds, subjects, sections, { count, groups }, owned)
      : [];

  return (
    <div className="grid gap-8 pb-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pb-0">
      <div className="space-y-6">
        {[...groups, { id: null, name: groups.length ? "Lainnya" : "Mapel", minPick: 0, maxPick: null }].map(
          (group) => {
            const list = subjects.filter((s) => s.groupId === group.id);
            if (list.length === 0) return null;
            return (
              <fieldset key={group.id ?? "lain"}>
                <legend className="mb-2 font-judul text-xl font-semibold">{group.name}</legend>
                <ul className="divide-y divide-abu-100 border-y border-abu-100">
                  {list.map((subject) => {
                    const options = sections.filter((s) => s.subjectId === subject.id);
                    const active = plan.has(subject.id);
                    const open = options.filter((s) => s.enrolled < s.capacity || owned.has(s.id)).length;
                    return (
                      <li key={subject.id} className="py-1">
                        <label className="flex min-h-11 cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            className="size-5 accent-pulpen"
                            checked={active}
                            disabled={saving || (!active && open === 0)}
                            onChange={() => toggle(subject.id)}
                          />
                          <span className={active ? "font-semibold" : ""}>
                            <Swatch color={subject.color} />
                            {subject.name}
                          </span>
                          <span
                            className={`ml-auto text-sm whitespace-nowrap ${open ? "text-abu-600" : "font-semibold text-stempel"}`}
                          >
                            {open ? `${open} kelas terbuka` : "Semua kelas penuh"}
                          </span>
                        </label>
                        {active && (
                          <div
                            className="mb-2 ml-8 space-y-1"
                            role="radiogroup"
                            aria-label={`Kelas ${subject.name}`}
                          >
                            {options.map((s) => {
                              const selected = plan.get(subject.id) === s.id;
                              const free = s.capacity - s.enrolled;
                              const mine = owned.has(s.id);
                              const clash = chosen.find(
                                (c) => c.subjectId !== s.subjectId && overlaps(c.meetings, s.meetings),
                              );
                              return (
                                <label
                                  key={s.id}
                                  className={`flex cursor-pointer items-start gap-3 rounded px-2 py-1.5 ${selected ? "bg-abu-50" : ""}`}
                                >
                                  <input
                                    type="radio"
                                    name={`kelas-${subject.id}`}
                                    className="mt-1 size-4 accent-pulpen"
                                    checked={selected}
                                    disabled={saving || (free <= 0 && !mine)}
                                    onChange={() => change(new Map(plan).set(subject.id, s.id))}
                                  />
                                  <span className="min-w-0 flex-1 text-[0.95rem] leading-snug">
                                    <span className="font-semibold">{s.code}</span> {meetingText(s.meetings)}
                                    <span className="block text-sm text-abu-600">
                                      {[s.teacher, s.room].filter(Boolean).join(", ")}
                                    </span>
                                    {clash && (
                                      <span className="block text-sm text-stempel">
                                        Bentrok dengan {clash.code}
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className={`text-sm whitespace-nowrap ${free <= 0 ? "font-semibold text-stempel" : free <= 3 ? "font-semibold" : "text-abu-600"}`}
                                  >
                                    {mine ? "Kursimu" : free <= 0 ? "Penuh" : `Sisa ${free}`}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            );
          },
        )}
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <Board
          days={days}
          periods={periods}
          items={chosen.map((s) => ({
            ...s,
            subject: nameOf(s.subjectId),
            color: subjects.find((x) => x.id === s.subjectId)?.color ?? "",
            clash: clashing.has(s.id),
          }))}
        />
        <div className="fixed inset-x-0 bottom-0 z-20 max-h-[60dvh] space-y-3 overflow-y-auto border-t border-abu-300 bg-white px-4 py-3 lg:static lg:mt-3 lg:max-h-none lg:border-0 lg:px-0">
          {stuck && (
            <Notice tone="awas">
              {conflicts[0] && (
                <p>
                  {conflicts[0][0].code} dan {conflicts[0][1].code} bentrok.
                </p>
              )}
              {taken.length > 0 && (
                <p>{taken.map((s) => s.code).join(" dan ")} baru saja penuh, jadi belum tersimpan.</p>
              )}
              {alternative?.found ? (
                <button type="button" className="tombol-tipis mt-2" onClick={() => change(alternative.next)}>
                  Susunkan jadwal yang cocok
                </button>
              ) : (
                <>
                  <p>Belum ada susunan kelas yang cocok untuk {picked.map((s) => s.name).join(", ")}.</p>
                  {swaps.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {swaps.map(({ drop, add }) => (
                        <button
                          key={`${drop}-${add}`}
                          type="button"
                          className="tombol-tipis"
                          onClick={() =>
                            change(planFor(subjectIds.map((id) => (id === drop ? add : id))).next)
                          }
                        >
                          Ganti {nameOf(drop)} dengan {nameOf(add)}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </Notice>
          )}
          <div aria-live="polite" className="empty:hidden">
            {status && !stuck && <Notice tone={status.tone}>{status.text}</Notice>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="tombol" disabled={blocked} onClick={save}>
              {saving ? "Menyimpan…" : status?.retry ? "Coba simpan lagi" : "Simpan pilihan"}
            </button>
            {held.length > 0 && !dirty && (
              <a href={pdfUrl} className="tombol-tipis min-h-11">
                Unduh jadwal PDF
              </a>
            )}
            <p className="text-abu-600">
              {problems[0] ??
                (dirty ? `${picked.length} mapel, belum disimpan` : held.length ? "Sudah tersimpan" : "")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

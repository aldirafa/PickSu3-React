"use client";

import { useState } from "react";
import type { Period } from "@/db/schema";

export function PeriodInputs({ periods }: { periods: Period[] }) {
  const [count, setCount] = useState(periods.length);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-medium">Jam pelajaran</legend>
      <label className="flex items-center gap-3">
        <span>Jumlah jam per hari</span>
        <input
          name="periodCount"
          type="number"
          min={1}
          max={16}
          value={count || ""}
          onChange={(e) => setCount(Math.min(16, Math.max(0, Number(e.target.value))))}
          className="max-w-20"
          required
        />
      </label>
      <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
          <div key={n} className="grid grid-cols-[4rem_1fr_1fr] items-center gap-2">
            <span>Jam {n}</span>
            <input
              name={`start${n - 1}`}
              type="time"
              defaultValue={periods[n - 1]?.start}
              aria-label={`Mulai jam ${n}`}
            />
            <input
              name={`end${n - 1}`}
              type="time"
              defaultValue={periods[n - 1]?.end}
              aria-label={`Selesai jam ${n}`}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

import type { ReactNode } from "react";
import { colorVar } from "@/lib/colors";

const TONES = {
  info: "border-pulpen bg-abu-50",
  salah: "border-stempel bg-[#fdf0f2]",
  beres: "border-lolos bg-[#eef8f2]",
  awas: "border-[#c79a00] bg-[#fffbe3]",
};

export function Notice({ tone = "info", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <div className={`rounded-r-md border-l-4 px-4 py-3 ${TONES[tone]}`}>{children}</div>;
}

export function Heading({
  title,
  children,
  aside,
}: {
  title: string;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl">{title}</h1>
        {children && <p className="mt-1 max-w-[65ch] text-abu-600">{children}</p>}
      </div>
      {aside && <div className="flex flex-wrap gap-2">{aside}</div>}
    </header>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: kontrolnya selalu dikirim lewat children
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-abu-600">{hint}</span>}
    </label>
  );
}

export const Swatch = ({ color }: { color: string }) => (
  <span
    aria-hidden
    className="mr-2 inline-block size-3 rounded-[2px]"
    style={{ background: colorVar(color) }}
  />
);

export const Scroll = ({ children }: { children: ReactNode }) => (
  <div className="overflow-x-auto">{children}</div>
);

/** Isi kelas: angka plus batang, merah saat penuh. */
export function Seats({ enrolled, capacity }: { enrolled: number; capacity: number }) {
  const full = enrolled >= capacity;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className="h-2 w-16 overflow-hidden rounded-full bg-abu-100">
        <span
          className={`block h-full ${full ? "bg-stempel" : "bg-pulpen"}`}
          style={{ width: `${Math.min(100, (enrolled / capacity) * 100)}%` }}
        />
      </span>
      {enrolled}/{capacity}
      {full && <strong className="text-stempel">Penuh</strong>}
    </span>
  );
}

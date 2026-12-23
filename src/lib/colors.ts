/** Warna mapel, diambil dari kertas asturo. Nilainya ada di globals.css. */
export const COLORS = ["kuning", "jingga", "merahmuda", "hijau", "toska", "biru", "ungu", "cokelat"] as const;
export type Color = (typeof COLORS)[number];
export const colorVar = (color: string) =>
  `var(--asturo-${COLORS.includes(color as Color) ? color : "kuning"})`;

// Spelarfärger (design.md 1.4) och formatering som bara gäller visningen.
export const PLAYER_COLORS = [
  { hex: '#E0383E', name: 'Röd' },
  { hex: '#2E9E4F', name: 'Grön' },
  { hex: '#3A7BD5', name: 'Blå' },
  { hex: '#D9711A', name: 'Orange' },
  { hex: '#9B59D0', name: 'Lila' },
  { hex: '#1A9A9A', name: 'Turkos' },
  { hex: '#D9488F', name: 'Rosa' },
  { hex: '#A8841A', name: 'Ockra' },
] as const;

/** Färgindex 0–7 för ett lagrat färgvärde (hex, "pc-3", index). */
export function colorIndex(color: unknown, fallback = 0): number {
  if (typeof color === 'number' && color >= 0 && color < 8) return Math.floor(color);
  if (typeof color === 'string') {
    const i = PLAYER_COLORS.findIndex((c) => c.hex.toLowerCase() === color.toLowerCase());
    if (i >= 0) return i;
    const m = /^(?:--)?pc-(\d)$/.exec(color);
    if (m) return Math.min(7, Math.max(0, Number(m[1]) - 1));
  }
  return ((fallback % 8) + 8) % 8;
}

export function colorHex(color: unknown, fallback = 0): string {
  return PLAYER_COLORS[colorIndex(color, fallback)]!.hex;
}

export function colorName(color: unknown, fallback = 0): string {
  return PLAYER_COLORS[colorIndex(color, fallback)]!.name;
}

const nf0 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 });

/** Hela procent, "48 %" (resultattavlan), "–" för null. */
export function formatWholePercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  return `${nf0.format(Math.round(value))} %`;
}

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  return nf0.format(Math.round(value));
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Tavlans ordning, grannar och sammanhängande bågar (regler 1.4).
import type { Section } from './types.ts';

export const BOARD_ORDER: readonly Section[] = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
];

const INDEX = new Map<Section, number>(BOARD_ORDER.map((s, i) => [s, i]));

export function boardIndex(section: Section): number {
  const i = INDEX.get(section);
  if (i === undefined) throw new Error(`Ogiltig sektion: ${String(section)}`);
  return i;
}

/** Grannarna till en sektion: [moturs, medurs] i tavlans ordning. */
export function neighbors(section: Section): readonly [Section, Section] {
  const i = boardIndex(section);
  return [BOARD_ORDER[(i + 19) % 20]!, BOARD_ORDER[(i + 1) % 20]!];
}

export function areNeighbors(a: Section, b: Section): boolean {
  const d = Math.abs(boardIndex(a) - boardIndex(b));
  return d === 1 || d === 19;
}

/**
 * Sant om sektionerna är parvis olika och bildar en sammanhängande båge
 * av längd 1–20. Ordningen i listan spelar ingen roll.
 */
export function isArc(sections: readonly Section[]): boolean {
  const n = sections.length;
  if (n < 1 || n > 20) return false;
  const present = new Array<boolean>(20).fill(false);
  for (const s of sections) {
    const i = boardIndex(s);
    if (present[i]) return false;
    present[i] = true;
  }
  if (n === 20) return true;
  // En båge har exakt en startpunkt: en sektion vars moturs-granne saknas.
  let starts = 0;
  for (let i = 0; i < 20; i++) {
    if (present[i] && !present[(i + 19) % 20]) starts++;
  }
  return starts === 1;
}

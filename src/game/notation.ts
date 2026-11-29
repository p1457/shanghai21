// Notation för pilar som i regler.md: S20, D5, T19, M, B (bull), BE (bullseye), 20 (= S20).
import { isSection, type Dart, type Field, type Throw3 } from './types.ts';

export function parseDart(text: string): Dart {
  const t = text.trim().toUpperCase();
  if (t === 'M') return { section: 'miss' };
  if (t === 'B') return { section: 'bull', mult: 'bull' };
  if (t === 'BE') return { section: 'bull', mult: 'bullseye' };
  const m = /^([SDT]?)(\d{1,2})$/.exec(t);
  const n = m ? Number(m[2]) : NaN;
  if (!m || !isSection(n)) throw new Error(`Okänd pil: ${text}`);
  const mult = m[1] === 'D' ? 'D' : m[1] === 'T' ? 'T' : 'S';
  return { section: n, mult };
}

export function formatDart(dart: Dart): string {
  if (dart.section === 'miss') return 'M';
  if (dart.section === 'bull') return dart.mult === 'bull' ? 'B' : 'BE';
  return `${dart.mult}${dart.section}`;
}

/** "S20, T20, S5" -> tre pilar. */
export function parseThrow(text: string): Throw3 {
  const darts = text.split(',').map(parseDart);
  if (darts.length !== 3) throw new Error(`Exakt 3 pilar krävs: ${text}`);
  return [darts[0]!, darts[1]!, darts[2]!];
}

/** "20,1,18 | 4,13,6" -> stegeomgångar. */
export function parseOmgangar(text: string): Throw3[] {
  return text.split('|').map(parseThrow);
}

export function parseField(text: string): Field {
  const t = text.trim().toLowerCase();
  if (t === 'stege') return 'stege';
  const n = Number(t);
  if (!isSection(n)) throw new Error(`Okänt fält: ${text}`);
  return n;
}

// Poängregler: siffrefält, Shanghai, lagliga val, strykning och stege (regler 2–3).
import { isArc } from './board.ts';
import {
  ALL_FIELDS,
  SECTIONS,
  isSectionDart,
  multValue,
  type Dart,
  type Field,
  type Section,
} from './types.ts';

export const SHANGHAI_BONUS = 50;
export const MAX_OMGANGAR = 7;

// ---------- Siffrefält ----------

/** Summan av pilarna som träffade n, utan Shanghai-bonus. */
export function numberFieldPoints(darts: readonly Dart[], n: Section): number {
  let sum = 0;
  for (const d of darts) {
    if (isSectionDart(d) && d.section === n) sum += multValue(d.mult) * n;
  }
  return sum;
}

/** Exakt en Sn, en Dn och en Tn bland rundans tre pilar, i valfri ordning. */
export function isShanghai(darts: readonly Dart[], n: Section): boolean {
  if (darts.length !== 3) return false;
  const mults = new Set<string>();
  for (const d of darts) {
    if (!isSectionDart(d) || d.section !== n) return false;
    mults.add(d.mult);
  }
  return mults.size === 3;
}

/** Siffran som rundan är en Shanghai på, eller null. */
export function shanghaiSection(darts: readonly Dart[]): Section | null {
  const first = darts[0];
  if (!first || !isSectionDart(first)) return null;
  return isShanghai(darts, first.section) ? first.section : null;
}

/** Poäng för siffrefältet n inklusive eventuell Shanghai-bonus (regler 2.1). */
export function numberFieldScore(darts: readonly Dart[], n: Section): number {
  return numberFieldPoints(darts, n) + (isShanghai(darts, n) ? SHANGHAI_BONUS : 0);
}

// ---------- Lagliga val ----------

function sortFields(fields: Iterable<Field>): Field[] {
  const set = new Set(fields);
  return ALL_FIELDS.filter((f) => set.has(f));
}

/** Sant om de tre pilarna bildar en startstege (regler 3.2). */
export function isStartStege(darts: readonly Dart[]): boolean {
  return omgangValid([], darts, 1);
}

/**
 * Lagliga fält efter rundans tre första pilar (regler 2.3):
 * träffade lediga siffror, plus Stege om den är ledig och pilarna bildar en startstege.
 */
export function legalFields(darts: readonly Dart[], freeFields: readonly Field[]): Field[] {
  const free = new Set(freeFields);
  const legal: Field[] = [];
  for (const d of darts) {
    if (isSectionDart(d) && free.has(d.section)) legal.push(d.section);
  }
  if (free.has('stege') && isStartStege(darts)) legal.push('stege');
  return sortFields(legal);
}

/** Strykning är tillåten endast när inga lagliga fält finns. */
export function canStrike(darts: readonly Dart[], freeFields: readonly Field[]): boolean {
  return freeFields.length > 0 && legalFields(darts, freeFields).length === 0;
}

export type AutoChoice =
  | { readonly type: 'choose'; readonly field: Field }
  | { readonly type: 'strike'; readonly field: Field };

/** Det automatiska valet när exakt ett alternativ finns, annars null (regler 2.3). */
export function autoChoice(darts: readonly Dart[], freeFields: readonly Field[]): AutoChoice | null {
  const legal = legalFields(darts, freeFields);
  if (legal.length === 1) return { type: 'choose', field: legal[0]! };
  if (legal.length === 0 && freeFields.length === 1) return { type: 'strike', field: freeFields[0]! };
  return null;
}

/** Lägsta lediga siffra (förslag på mål), annars Stege om den är ledig. */
export function suggestTarget(freeFields: readonly Field[]): Field | null {
  return sortFields(freeFields)[0] ?? null;
}

// ---------- Stege ----------

/**
 * Är omgång k (1–7) giltig givet stegen `prev` (A_{k-1})? Regler 3.2, 3.3 och 3.5.
 */
export function omgangValid(prev: readonly Section[], darts: readonly Dart[], k: number): boolean {
  if (darts.length !== 3) return false;
  if (k === MAX_OMGANGAR) {
    if (prev.length !== 18) return false;
    const missing = SECTIONS.filter((s) => !prev.includes(s));
    const bulls = darts.filter((d) => d.section === 'bull').length;
    const secs = darts.filter(isSectionDart).map((d) => d.section);
    return (
      bulls === 1 &&
      secs.length === 2 &&
      secs[0] !== secs[1] &&
      secs.every((s) => missing.includes(s))
    );
  }
  if (k < 1 || k > 6 || prev.length !== 3 * (k - 1)) return false;
  if (!darts.every(isSectionDart)) return false;
  const secs = darts.map((d) => (d as { section: Section }).section);
  if (new Set(secs).size !== 3) return false;
  if (secs.some((s) => prev.includes(s))) return false;
  return isArc([...prev, ...secs]);
}

export type StegeStatus = 'ok' | 'misslyckad' | 'kanFortsatta' | 'komplett';

export interface StegeValidation {
  /**
   * - ok: inga fel hittills, men sista omgången är inte färdigkastad (eller listan är tom)
   * - misslyckad: en färdig omgång är ogiltig
   * - kanFortsatta: 1–6 lyckade omgångar, spelaren väljer stanna eller fortsätta
   * - komplett: alla 7 omgångar lyckade
   */
  readonly status: StegeStatus;
  /** Antal lyckade omgångar (k). */
  readonly completed: number;
  /** Index (0-baserat) för den misslyckade omgången, annars null. */
  readonly failedAt: number | null;
  /** Stegens sektioner (A_k) efter de lyckade omgångarna. */
  readonly sections: readonly Section[];
}

/**
 * Validerar en stege omgång för omgång. Sista omgången får vara ofullständig (< 3 pilar).
 * Kastar fel för omöjlig indata: fler än 7 omgångar, en ofullständig omgång som inte är
 * sist, eller omgångar efter en misslyckad omgång.
 */
export function validateStege(omgangar: readonly (readonly Dart[])[]): StegeValidation {
  if (omgangar.length > MAX_OMGANGAR) throw new Error('En stege har högst 7 omgångar');
  const sections: Section[] = [];
  for (let i = 0; i < omgangar.length; i++) {
    const o = omgangar[i]!;
    const last = i === omgangar.length - 1;
    if (o.length > 3) throw new Error('En omgång har högst 3 pilar');
    if (o.length < 3) {
      if (!last) throw new Error('Endast sista omgången får vara ofullständig');
      return { status: 'ok', completed: i, failedAt: null, sections };
    }
    if (!omgangValid(sections, o, i + 1)) {
      if (!last) throw new Error('Inga omgångar får följa efter en misslyckad omgång');
      return { status: 'misslyckad', completed: i, failedAt: i, sections };
    }
    for (const d of o) if (isSectionDart(d)) sections.push(d.section);
  }
  const k = omgangar.length;
  if (k === 0) return { status: 'ok', completed: 0, failedAt: null, sections };
  return { status: k === MAX_OMGANGAR ? 'komplett' : 'kanFortsatta', completed: k, failedAt: null, sections };
}

/** Bull och bullseye i stegens 7:e omgång (regler 3.7, BESLUTAT). */
export const BULL_POINTS = 25;
export const BULLSEYE_POINTS = 50;

/** En stegepils värde: sektion × multiplikator, bull 25, bullseye 50, miss 0 (regler 3.7). */
export function stegeDartPoints(dart: Dart): number {
  if (dart.section === 'miss') return 0;
  if (dart.section === 'bull') return dart.mult === 'bull' ? BULL_POINTS : BULLSEYE_POINTS;
  return dart.section * multValue(dart.mult);
}

/**
 * Stegens poäng hittills: summan av pilarna i de lyckade omgångarna (regler 3.7).
 * Används för "Stanna (X p)". En påbörjad eller misslyckad omgång räknas inte.
 */
export function stegePoints(omgangar: readonly (readonly Dart[])[]): number {
  const v = validateStege(omgangar);
  let sum = 0;
  for (let i = 0; i < v.completed; i++) for (const d of omgangar[i]!) sum += stegeDartPoints(d);
  return sum;
}

/** Poäng för en avslutad stege: 0 om den misslyckades, annars summan av pilarna. */
export function stegeRoundScore(omgangar: readonly (readonly Dart[])[]): number {
  const v = validateStege(omgangar);
  return v.status === 'misslyckad' || v.status === 'ok' ? 0 : stegePoints(omgangar);
}

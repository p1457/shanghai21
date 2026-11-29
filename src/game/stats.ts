// Statistik: markeringar, träffar, pilar, MPR, träffprocent och snitt (regler 4).
import { validateStege } from './scoring.ts';
import {
  SECTIONS,
  isSectionDart,
  multValue,
  type Dart,
  type Field,
  type PlayerState,
  type RoundInput,
  type RoundResult,
  type RoundStats,
  type Section,
} from './types.ts';

/** Markeringar för en pil som räknas som träff: S/D/T = 1/2/3, bull 1, bullseye 2. */
export function dartMarks(dart: Dart): number {
  if (dart.section === 'miss') return 0;
  if (dart.section === 'bull') return dart.mult === 'bull' ? 1 : 2;
  return multValue(dart.mult);
}

/** Statistik för en avslutad runda (regler 4.1). */
export function roundStats(input: RoundInput, field: Field, struck: boolean): RoundStats {
  if (input.kind === 'normal') {
    if (struck || field === 'stege') return { marks: 0, hits: 0, darts: 3 };
    let marks = 0;
    let hits = 0;
    for (const d of input.darts) {
      if (isSectionDart(d) && d.section === field) {
        hits++;
        marks += multValue(d.mult);
      }
    }
    return { marks, hits, darts: 3 };
  }
  const v = validateStege(input.omgangar);
  let marks = 0;
  let hits = 0;
  input.omgangar.forEach((o, i) => {
    if (i < v.completed) {
      hits += o.length;
      for (const d of o) marks += dartMarks(d);
    }
  });
  return { marks, hits, darts: input.omgangar.reduce((n, o) => n + o.length, 0) };
}

export interface Totals {
  readonly marks: number;
  readonly hits: number;
  readonly darts: number;
  readonly rounds: number;
  readonly points: number;
  readonly shanghais: number;
}

export const EMPTY_TOTALS: Totals = { marks: 0, hits: 0, darts: 0, rounds: 0, points: 0, shanghais: 0 };

/** Summerar rundor (en runda, en match, flera matcher). Summering sker före division. */
export function sumRounds(rounds: Iterable<RoundResult>): Totals {
  let marks = 0, hits = 0, darts = 0, n = 0, points = 0, shanghais = 0;
  for (const r of rounds) {
    marks += r.stats.marks;
    hits += r.stats.hits;
    darts += r.stats.darts;
    n++;
    points += r.score;
    if (r.shanghai) shanghais++;
  }
  return { marks, hits, darts, rounds: n, points, shanghais };
}

export function addTotals(a: Totals, b: Totals): Totals {
  return {
    marks: a.marks + b.marks,
    hits: a.hits + b.hits,
    darts: a.darts + b.darts,
    rounds: a.rounds + b.rounds,
    points: a.points + b.points,
    shanghais: a.shanghais + b.shanghais,
  };
}

/** MPR = markeringar × 3 / pilar (A5). null om inga pilar kastats. */
export function mpr(t: Pick<Totals, 'marks' | 'darts'>): number | null {
  return t.darts === 0 ? null : (t.marks * 3) / t.darts;
}

/** Träffprocent = träffar / pilar × 100. null om inga pilar kastats. */
export function hitPercent(t: Pick<Totals, 'hits' | 'darts'>): number | null {
  return t.darts === 0 ? null : (t.hits / t.darts) * 100;
}

/** Snitt = poäng per avslutad runda (A11). null om inga rundor spelats. */
export function average(t: Pick<Totals, 'points' | 'rounds'>): number | null {
  return t.rounds === 0 ? null : t.points / t.rounds;
}

export interface PlayerMatchStats extends Totals {
  readonly mpr: number | null;
  readonly hitPercent: number | null;
  readonly average: number | null;
}

/** Statistik för en spelare i en match. */
export function playerStats(player: Pick<PlayerState, 'rounds'>): PlayerMatchStats {
  const t = sumRounds(player.rounds);
  return { ...t, mpr: mpr(t), hitPercent: hitPercent(t), average: average(t) };
}

/**
 * Träffar och pilar per siffra, räknat över rundor där siffran var valt fält,
 * strukna rundor inräknade (A12).
 */
export function perNumberTotals(rounds: Iterable<RoundResult>): Record<Section, { hits: number; darts: number }> {
  const out = {} as Record<Section, { hits: number; darts: number }>;
  for (const s of SECTIONS) out[s] = { hits: 0, darts: 0 };
  for (const r of rounds) {
    if (r.field === 'stege') continue;
    out[r.field].hits += r.stats.hits;
    out[r.field].darts += r.stats.darts;
  }
  return out;
}

// ---------- Formatering (A13) ----------

export const NO_VALUE = '–';

function fmt(value: number | null, decimals: number): string {
  if (value === null || !Number.isFinite(value)) return NO_VALUE;
  const f = 10 ** decimals;
  return (Math.round(value * f + Number.EPSILON) / f).toFixed(decimals).replace('.', ',');
}

/** MPR med 2 decimaler, t.ex. "3,25". */
export function formatMpr(value: number | null): string {
  return fmt(value, 2);
}

/** Procent med 1 decimal och procenttecken, t.ex. "66,7 %" (hårt mellanslag). */
export function formatPercent(value: number | null): string {
  const s = fmt(value, 1);
  return s === NO_VALUE ? s : `${s} %`;
}

/** Snitt med 1 decimal, t.ex. "94,0". */
export function formatAverage(value: number | null): string {
  return fmt(value, 1);
}

// Hjälp för lagringstesterna: bygger riktiga matcher med reducern i src/game (används inte av appen).
import { createMatch, SECTIONS, type MatchState, type Mult } from '../game/index.ts';
import { playStege, throwDarts } from '../game/testHelpers.ts';
import type { SavedMatch } from './types.ts';

export interface PlanOptions {
  /** Multiplikatorn på den enda träffen i varje sifferrunda. */
  mult?: Mult;
  /** Siffror där spelaren slår Shanghai (S+D+T) i stället. */
  shanghaiOn?: number[];
  /** Stegen i runda 21, t.ex. "20,1,18" (stannar) eller null för strykning (M, M, M). */
  stege?: string | null;
  /** true om sista stegeomgången misslyckas (då avslutas rundan automatiskt). */
  stegeFails?: boolean;
}

/** Runda r (1–20) tar siffran r. Runda 21 är stegen. */
function playTurn(s: MatchState, round: number, o: PlanOptions): MatchState {
  if (round <= 20) {
    const n = SECTIONS[round - 1]!;
    if (o.shanghaiOn?.includes(n)) return throwDarts(s, `S${n}, D${n}, T${n}`);
    return throwDarts(s, `${o.mult ?? 'S'}${n}, M, M`);
  }
  if (o.stege === null) return throwDarts(s, 'M, M, M'); // sista fältet stryks automatiskt (K8)
  return playStege(s, o.stege ?? '20,1,18', !o.stegeFails);
}

/** Förväntad totalpoäng för en plan. */
export function expectedTotal(o: PlanOptions, stegeScore = 39): number { // 20+1+18
  const m = o.mult === 'D' ? 2 : o.mult === 'T' ? 3 : 1;
  let t = 0;
  for (const n of SECTIONS) t += o.shanghaiOn?.includes(n) ? 6 * n + 50 : m * n;
  return t + (o.stege === null || o.stegeFails ? 0 : stegeScore);
}

/** Spelar en hel match (21 rundor per spelare) och returnerar den som SavedMatch. */
export function buildMatch(
  id: string,
  players: { id: string; name?: string; plan?: PlanOptions }[],
  finishedAt: number,
): SavedMatch {
  let s = createMatch({ players: players.map((p) => ({ id: p.id, name: p.name ?? p.id })) });
  for (let round = 1; round <= 21; round++) {
    for (const p of players) s = playTurn(s, round, p.plan ?? {});
  }
  if (!s.finished) throw new Error('Matchen blev inte klar');
  return { id, setup: s.setup, events: [...s.events], startedAt: finishedAt - 1000, updatedAt: finishedAt, finishedAt };
}

/** En påbörjad match med några pilar. */
export function buildActive(id: string, playerIds: string[]): SavedMatch {
  let s = createMatch({ players: playerIds.map((p) => ({ id: p, name: p })) });
  s = throwDarts(s, 'S1, M');
  return { id, setup: s.setup, events: [...s.events], startedAt: 1, updatedAt: 2, finishedAt: null };
}

// Hjälpfunktioner för tester av spellogiken (används inte av appen).
import { createMatch, matchReducer } from './match.ts';
import { parseDart, parseField, parseOmgangar } from './notation.ts';
import { ALL_FIELDS, type Field, type MatchAction, type MatchState } from './types.ts';

/** "alla", "alla utom 20, 5", "endast 7" -> lediga fält. */
export function parseFree(spec: string): Field[] {
  const s = spec.trim();
  if (s === 'alla') return [...ALL_FIELDS];
  const m = /^(alla utom|endast) (.+)$/.exec(s);
  if (!m) throw new Error(`Okänd lediga-spec: ${spec}`);
  const listed = m[2]!.split(',').map(parseField);
  return m[1] === 'endast'
    ? ALL_FIELDS.filter((f) => listed.includes(f))
    : ALL_FIELDS.filter((f) => !listed.includes(f));
}

/** Utför åtgärder och kräver att ingen av dem ger fel. */
export function run(state: MatchState, ...actions: MatchAction[]): MatchState {
  for (const a of actions) {
    state = matchReducer(state, a);
    if (state.error) throw new Error(`${a.type}: ${state.error}`);
  }
  return state;
}

/** Kastar pilar i notation, t.ex. "S20, T20, S5". */
export function throwDarts(state: MatchState, text: string): MatchState {
  return run(state, ...text.split(',').map((t) => ({ type: 'addDart' as const, dart: parseDart(t) })));
}

/**
 * En enspelarmatch där exakt fälten i `free` är lediga. Övriga fält fylls med
 * rundor som ger 0 poäng (Stege först, eftersom den måste strykas).
 */
export function matchWithFree(free: readonly Field[], playerId = 'A'): MatchState {
  let s = createMatch({ players: [{ id: playerId, name: playerId }] });
  const taken = ALL_FIELDS.filter((f) => !free.includes(f));
  const occupy = [...taken.filter((f) => f === 'stege'), ...taken.filter((f) => f !== 'stege')];
  for (const f of occupy) {
    if (f === 'stege') {
      s = throwDarts(s, 'M, M, M');
      if (s.turn?.phase === 'choosing') s = run(s, { type: 'strike', field: 'stege' });
    } else {
      // En singel på f och två missar: Lagliga = {f}, så valet sker automatiskt.
      s = throwDarts(s, `S${f}, M, M`);
    }
  }
  return s;
}

/**
 * Spelar en stege från rundans början: "20,1,18 | 4,13,6" och beslut efter varje lyckad
 * omgång. Väljer Stege om spelaren måste välja. Stannar om sista beslutet är "stanna".
 */
export function playStege(state: MatchState, kast: string, stopAtEnd: boolean): MatchState {
  const omg = kast.split('|').map((o) => o.trim());
  parseOmgangar(kast); // validerar notationen
  let s = throwDarts(state, omg[0]!);
  if (s.turn?.phase === 'choosing') s = run(s, { type: 'chooseField', field: 'stege' });
  for (const o of omg.slice(1)) {
    s = run(s, { type: 'stegeContinue' });
    s = throwDarts(s, o);
  }
  if (stopAtEnd) s = run(s, { type: 'stegeStop' });
  return s;
}

export function lastRound(state: MatchState, player = 0) {
  const rounds = state.players[player]!.rounds;
  return rounds[rounds.length - 1]!;
}

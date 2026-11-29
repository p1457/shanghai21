// UI-nivåns åtgärder ovanpå matchReducer. Ingen spellogik här, bara orkestrering av
// händelser (t.ex. att stegeläget väljer Stege automatiskt) och härledda etiketter.
import {
  formatDart,
  matchReducer,
  replay,
  type Dart,
  type Field,
  type MatchEvent,
  type MatchState,
  type RoundResult,
} from '../game/index.ts';

export type UiAction =
  | { type: 'dart'; dart: Dart }
  | { type: 'replaceDart'; index: number; dart: Dart }
  | { type: 'event'; event: MatchEvent }
  | { type: 'undo' }
  | { type: 'removeLastDart' }
  /** "Nästa": fyller rundans återstående pilar med Miss (bara vanlig inmatning). */
  | { type: 'fillMiss' }
  /** Går tillbaka till de första `length` händelserna (används för att ångra "Nästa" i ett steg). */
  | { type: 'truncate'; length: number };

/**
 * Tillstånd som UI:t aldrig visar: i stegeläget med en giltig start (som även träffat
 * lediga siffror) har spelaren redan valt Stege, så UI:t skickar chooseField('stege').
 */
function isHiddenStegeChoice(s: MatchState): boolean {
  return s.inputMode === 'stege' && s.turn?.phase === 'choosing' && s.turn.legal.includes('stege');
}

function addDart(state: MatchState, dart: Dart): MatchState {
  let next = matchReducer(state, { type: 'addDart', dart });
  if (next.error) return next;
  if (isHiddenStegeChoice(next)) next = matchReducer(next, { type: 'chooseField', field: 'stege' });
  return next;
}

function applyEvent(state: MatchState, event: MatchEvent): MatchState {
  return event.type === 'addDart' ? addDart(state, event.dart) : matchReducer(state, event);
}

/** Pilarna som visas i pilplatserna för den pågående turen. */
export function visibleDarts(state: MatchState): readonly Dart[] {
  const t = state.turn;
  if (!t) return [];
  if (t.phase === 'throwing' || t.phase === 'choosing') return t.darts;
  if (t.awaitingDecision) return t.omgangar[t.omgangar.length - 1] ?? [];
  return t.current;
}

/** Antal pilar i hela den pågående turen. */
function turnDartCount(state: MatchState): number {
  const t = state.turn;
  if (!t) return 0;
  if (t.phase === 'throwing' || t.phase === 'choosing') return t.darts.length;
  return t.omgangar.length * 3 + t.current.length;
}

/** Index i turens pilar för pilplats i (0–2). */
function globalDartIndex(state: MatchState, slot: number): number {
  const t = state.turn;
  if (!t || t.phase === 'throwing' || t.phase === 'choosing') return slot;
  if (t.awaitingDecision) return (t.omgangar.length - 1) * 3 + slot;
  return t.omgangar.length * 3 + slot;
}

/**
 * Spelar om `events` ovanpå de första `prefix` händelserna. Händelser som inte längre är
 * giltiga (t.ex. ett fältval som pilarna inte tillåter längre) hoppas över, men allt annat
 * behålls, även rättningar av tidigare rundor (editRound).
 */
function rebuild(state: MatchState, prefix: number, events: readonly MatchEvent[]): MatchState {
  let next = replay(state.setup, state.events.slice(0, prefix));
  for (const e of events) {
    if (next.finished && e.type !== 'editRound') continue;
    const after = applyEvent(next, e);
    if (!after.error) next = after;
  }
  return { ...next, error: null };
}

/** Index i händelseloggen för turens pil nr g (0-baserat), eller -1. */
function dartEventIndex(state: MatchState, g: number): number {
  const total = turnDartCount(state);
  let fromEnd = total - g;
  for (let idx = state.events.length - 1; idx >= 0; idx--) {
    if (state.events[idx]!.type === 'addDart' && --fromEnd === 0) return idx;
  }
  return -1;
}

function replaceDart(state: MatchState, slot: number, dart: Dart): MatchState {
  const g = globalDartIndex(state, slot);
  if (g >= turnDartCount(state)) return addDart(state, dart);
  const idx = dartEventIndex(state, g);
  if (idx < 0) return { ...state, error: 'Pilen hittades inte' };
  return rebuild(state, idx, [{ type: 'addDart', dart }, ...state.events.slice(idx + 1)]);
}

/**
 * "‹ Ändra pilar": tar bort turens sista pil och de beslut som följde på den, men behåller
 * rättningar av tidigare rundor som gjorts under tiden.
 */
function removeLastDart(state: MatchState): MatchState {
  const total = turnDartCount(state);
  if (total === 0) return { ...state, error: 'Ingen pil att ångra' };
  const idx = dartEventIndex(state, total - 1);
  if (idx < 0) return matchReducer(state, { type: 'removeLastDart' });
  return rebuild(state, idx, state.events.slice(idx + 1).filter((e) => e.type === 'editRound'));
}

function undo(state: MatchState): MatchState {
  let next = matchReducer(state, { type: 'undo' });
  while (!next.error && isHiddenStegeChoice(next)) next = matchReducer(next, { type: 'undo' });
  return next;
}

export function gameReducer(state: MatchState, action: UiAction): MatchState {
  switch (action.type) {
    case 'dart':
      return addDart(state, action.dart);
    case 'replaceDart':
      return replaceDart(state, action.index, action.dart);
    case 'event':
      return applyEvent(state, action.event);
    case 'undo':
      return undo(state);
    case 'removeLastDart':
      return removeLastDart(state);
    case 'fillMiss': {
      const t = state.turn;
      if (!t || t.phase !== 'throwing' || state.inputMode !== 'normal') {
        return { ...state, error: 'Nästa går bara att använda vid vanlig inmatning' };
      }
      let next = state;
      for (let i = t.darts.length; i < 3; i++) {
        next = addDart(next, { section: 'miss' });
        if (next.error) return next;
      }
      return next;
    }
    case 'truncate':
      return replay(state.setup, state.events.slice(0, Math.max(0, action.length)));
  }
}

// ---------- Etiketter ----------

export function genitive(name: string): string {
  return /[sxz]$/i.test(name) ? name : `${name}s`;
}

export function fieldLabel(field: Field): string {
  return field === 'stege' ? 'Stege' : String(field);
}

/** Kort visningstext för en pil: "T20", "Miss", "Bull", "Bullseye". */
export function dartLabel(dart: Dart, ladder = false): string {
  if (dart.section === 'miss') return 'Miss';
  if (dart.section === 'bull') return dart.mult === 'bull' ? 'Bull' : 'Bullseye';
  return ladder ? `St ${formatDart(dart)}` : formatDart(dart);
}

const MULT_WORD = { S: 'singel', D: 'dubbel', T: 'trippel' } as const;

export function dartSpoken(dart: Dart): string {
  if (dart.section === 'miss') return 'miss';
  if (dart.section === 'bull') return dart.mult === 'bull' ? 'bull' : 'bullseye';
  return `${MULT_WORD[dart.mult]} ${dart.section}`;
}

/** Etikett för Ångra: vad som ångras. null när inget finns att ångra. */
export function undoLabel(state: MatchState): string | null {
  const last = state.events[state.events.length - 1];
  if (!last) return null;
  let before: MatchState | null = null;
  try {
    before = replay(state.setup, state.events.slice(0, -1));
  } catch {
    before = null;
  }
  const idx = before?.currentPlayerIndex;
  const name = idx === null || idx === undefined ? '' : (state.setup.players[idx]?.name ?? '');
  switch (last.type) {
    case 'addDart':
      // Pilen avslutade en runda automatiskt: säg vems runda som öppnas igen.
      if (before && roundCount(before) < roundCount(state)) return `Ångra ${genitive(name)} val (${dartLabel(last.dart)})`;
      return `Ångra ${dartLabel(last.dart)}`;
    case 'chooseField':
      if (last.field === 'stege' && before?.inputMode === 'stege') {
        const prevDart = state.events[state.events.length - 2];
        return prevDart?.type === 'addDart' ? `Ångra ${dartLabel(prevDart.dart)}` : 'Ångra';
      }
      return `Ångra ${genitive(name)} val`;
    case 'strike':
      return `Ångra ${genitive(name)} strykning`;
    case 'stegeStop':
      return `Ångra ${genitive(name)} val`;
    case 'stegeContinue':
      return 'Ångra Fortsätt';
    case 'enterStegeMode':
      return 'Ångra Stege';
    case 'exitStegeMode':
      return 'Ångra Avbryt';
    case 'editRound':
      return 'Ångra rättning';
  }
}

// ---------- Utfall av en åtgärd (för toast och effekter) ----------

export interface Outcome {
  /** En runda blev klar. */
  finished?: {
    playerIndex: number;
    playerName: string;
    result: RoundResult;
    /** Stegeläget var låst men pilarna bildade ingen stege. */
    invalidStegeStart: boolean;
  };
  /** En stegeomgång lyckades och spelaren ska välja stanna/fortsätt. */
  stegeOmgang?: number;
  /** Ny ensam ledare (inte vid första rundan, inte vid delad ledning). */
  newLeader?: string;
  shanghai?: boolean;
}

function roundCount(s: MatchState): number {
  return s.players.reduce((n, p) => n + p.rounds.length, 0);
}

export function leaderIds(s: MatchState): string[] {
  if (s.players.every((p) => p.rounds.length === 0)) return [];
  const best = Math.max(...s.players.map((p) => p.total));
  return s.players.filter((p) => p.total === best).map((p) => p.id);
}

/** Jämför tillståndet före och efter en framåtriktad åtgärd. */
export function outcomeOf(prev: MatchState, next: MatchState): Outcome {
  const out: Outcome = {};
  if (next.error || next.events.length <= prev.events.length) return out;
  if (roundCount(next) > roundCount(prev)) {
    const pi = next.players.findIndex((p, i) => p.rounds.length > prev.players[i]!.rounds.length);
    if (pi >= 0) {
      const p = next.players[pi]!;
      const result = p.rounds[p.rounds.length - 1]!;
      out.finished = {
        playerIndex: pi,
        playerName: p.name,
        result,
        invalidStegeStart: prev.inputMode === 'stege' && result.input.kind === 'normal',
      };
      if (result.shanghai) out.shanghai = true;
      const before = leaderIds(prev);
      const after = leaderIds(next);
      // Ny ensam ledare som inte ledde förut (ingen effekt vid delad ledning).
      if (before.length > 0 && after.length === 1 && !before.includes(after[0]!)) out.newLeader = after[0]!;
    }
  }
  const t = next.turn;
  const pt = prev.turn;
  if (t?.phase === 'stege' && t.awaitingDecision) {
    const prevCount = pt?.phase === 'stege' ? pt.omgangar.length : 0;
    const prevAwaiting = pt?.phase === 'stege' && pt.awaitingDecision;
    if (t.omgangar.length > prevCount || !prevAwaiting) out.stegeOmgang = t.omgangar.length;
  }
  return out;
}

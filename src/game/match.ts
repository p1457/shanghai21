// Ren reducer för en hel match. Tillståndet räknas alltid fram ur en händelselogg,
// så ångra i flera steg = ta bort händelser och räkna om (regler K16).
import { checkRoundInput, evaluateRound, roundField } from './round.ts';
import { autoChoice, legalFields, suggestTarget, validateStege, MAX_OMGANGAR } from './scoring.ts';
import {
  ALL_FIELDS,
  MAX_PLAYERS,
  ROUNDS_PER_PLAYER,
  type Field,
  type InputMode,
  type MatchAction,
  type MatchEvent,
  type MatchSetup,
  type MatchState,
  type PlayerState,
  type RoundInput,
  type RoundResult,
  type Throw3,
  type TurnState,
} from './types.ts';

/** Minsta möjliga tillstånd som händelserna verkar på. */
interface Core {
  readonly inputs: readonly (readonly RoundInput[])[];
  readonly turn: TurnState;
  readonly inputMode: InputMode;
}

class RuleError extends Error {}

const EMPTY_TURN: TurnState = { phase: 'throwing', darts: [] };

// ---------- Hjälpfunktioner ----------

/** Lediga fält givet en spelares avslutade rundor. */
export function freeFieldsOf(inputs: readonly RoundInput[]): Field[] {
  const used = new Set(inputs.map(roundField));
  return ALL_FIELDS.filter((f) => !used.has(f));
}

/** Utvärderar en spelares rundor i ordning. Kastar fel om någon runda är olaglig. */
export function evaluateRounds(inputs: readonly RoundInput[]): RoundResult[] {
  const results: RoundResult[] = [];
  const done: RoundInput[] = [];
  for (const input of inputs) {
    results.push(evaluateRound(input, freeFieldsOf(done)));
    done.push(input);
  }
  return results;
}

function currentIndex(inputs: readonly (readonly RoundInput[])[]): number | null {
  const min = Math.min(...inputs.map((r) => r.length));
  if (min >= ROUNDS_PER_PLAYER) return null;
  return inputs.findIndex((r) => r.length === min);
}

function validateSetup(setup: MatchSetup): void {
  const n = setup.players.length;
  if (n < 1 || n > MAX_PLAYERS) throw new RuleError(`En match har 1–${MAX_PLAYERS} spelare`);
  if (new Set(setup.players.map((p) => p.id)).size !== n) throw new RuleError('Spelar-id måste vara unika');
}

// ---------- Händelser ----------

function finishRound(core: Core, player: number, input: RoundInput): Core {
  // Validerar (kastar vid fel) innan rundan förs in.
  evaluateRound(input, freeFieldsOf(core.inputs[player]!));
  const inputs = core.inputs.map((r, i) => (i === player ? [...r, input] : r));
  return { inputs, turn: EMPTY_TURN, inputMode: 'normal' };
}

function startStege(core: Core, darts: Throw3): Core {
  return {
    ...core,
    turn: { phase: 'stege', omgangar: [darts], current: [], awaitingDecision: true },
    inputMode: 'stege',
  };
}

/** Efter rundans tredje pil: automatiskt val om exakt ett alternativ finns, annars val. */
function afterThreeDarts(core: Core, player: number, darts: Throw3): Core {
  const free = freeFieldsOf(core.inputs[player]!);
  const auto = autoChoice(darts, free);
  if (auto?.type === 'choose' && auto.field === 'stege') return startStege(core, darts);
  if (auto) return finishRound(core, player, { kind: 'normal', darts, field: auto.field });
  const legal = legalFields(darts, free);
  return { ...core, turn: { phase: 'choosing', darts, legal, mustStrike: legal.length === 0 } };
}

function applyEvent(setup: MatchSetup, core: Core, event: MatchEvent): Core {
  if (event.type === 'editRound') return applyEdit(setup, core, event);

  const player = currentIndex(core.inputs);
  if (player === null) throw new RuleError('Matchen är slut');
  const turn = core.turn;
  const free = freeFieldsOf(core.inputs[player]!);

  switch (event.type) {
    case 'addDart': {
      if (turn.phase === 'throwing') {
        const darts = [...turn.darts, event.dart];
        if (darts.length < 3) return { ...core, turn: { phase: 'throwing', darts } };
        return afterThreeDarts(core, player, [darts[0]!, darts[1]!, darts[2]!]);
      }
      if (turn.phase === 'choosing') throw new RuleError('Välj fält innan nästa pil');
      if (turn.awaitingDecision) throw new RuleError('Välj stanna eller fortsätt först');
      const current = [...turn.current, event.dart];
      if (current.length < 3) return { ...core, turn: { ...turn, current } };
      const omgangar = [...turn.omgangar, [current[0]!, current[1]!, current[2]!] as const];
      const v = validateStege(omgangar);
      if (v.status === 'misslyckad' || v.status === 'komplett') {
        return finishRound(core, player, { kind: 'stege', omgangar });
      }
      return { ...core, turn: { phase: 'stege', omgangar, current: [], awaitingDecision: true } };
    }
    case 'chooseField': {
      if (turn.phase !== 'choosing') throw new RuleError('Inget fält att välja just nu');
      if (!turn.legal.includes(event.field)) throw new RuleError(`Fältet ${String(event.field)} är inget lagligt val`);
      if (event.field === 'stege') return startStege(core, turn.darts);
      return finishRound(core, player, { kind: 'normal', darts: turn.darts, field: event.field });
    }
    case 'strike': {
      if (turn.phase !== 'choosing' || !turn.mustStrike) throw new RuleError('Strykning är inte tillåten');
      if (!free.includes(event.field)) throw new RuleError(`Fältet ${String(event.field)} är inte ledigt`);
      return finishRound(core, player, { kind: 'normal', darts: turn.darts, field: event.field });
    }
    case 'enterStegeMode': {
      if (turn.phase !== 'throwing') throw new RuleError('Stegeläget kan bara väljas innan rundans tre första pilar');
      if (!free.includes('stege')) throw new RuleError('Stege är redan upptagen');
      return { ...core, inputMode: 'stege' };
    }
    case 'exitStegeMode': {
      if (turn.phase !== 'throwing') throw new RuleError('Stegeläget kan inte lämnas nu');
      return { ...core, inputMode: 'normal' };
    }
    case 'stegeContinue': {
      if (turn.phase !== 'stege' || !turn.awaitingDecision) throw new RuleError('Inget stegebeslut att fatta');
      if (turn.omgangar.length >= MAX_OMGANGAR) throw new RuleError('Stegen är redan komplett');
      return { ...core, turn: { ...turn, awaitingDecision: false } };
    }
    case 'stegeStop': {
      if (turn.phase !== 'stege' || !turn.awaitingDecision) throw new RuleError('Inget stegebeslut att fatta');
      return finishRound(core, player, { kind: 'stege', omgangar: turn.omgangar });
    }
  }
}

function applyEdit(
  setup: MatchSetup,
  core: Core,
  event: Extract<MatchEvent, { type: 'editRound' }>,
): Core {
  const p = setup.players.findIndex((pl) => pl.id === event.playerId);
  if (p < 0) throw new RuleError('Okänd spelare');
  const old = core.inputs[p]!;
  if (!Number.isInteger(event.roundIndex) || event.roundIndex < 0 || event.roundIndex >= old.length) {
    throw new RuleError('Rundan finns inte');
  }
  const current = currentIndex(core.inputs);
  const midTurn = core.turn.phase !== 'throwing';
  if (current === p && midTurn) throw new RuleError('Avsluta eller ångra den pågående turen först');

  const next = old.map((r, i) => (i === event.roundIndex ? event.input : r));
  // Räkna om alla spelarens rundor. Blir någon senare runda olaglig avvisas rättningen.
  const done: RoundInput[] = [];
  for (let i = 0; i < next.length; i++) {
    const err = checkRoundInput(next[i]!, freeFieldsOf(done));
    if (err) throw new RuleError(i === event.roundIndex ? err : `Rättningen gör runda ${i + 1} ogiltig: ${err}`);
    done.push(next[i]!);
  }
  const inputs = core.inputs.map((r, i) => (i === p ? next : r));
  const inputMode =
    current === p && core.inputMode === 'stege' && !freeFieldsOf(next).includes('stege') ? 'normal' : core.inputMode;
  return { ...core, inputs, inputMode };
}

// ---------- Härledning av MatchState ----------

/**
 * Vinnare enligt regler 5: högst totalpoäng, delad vinst vid lika, en ensam spelare vinner.
 * Returnerar null om matchen inte är slut (någon har spelat färre än 21 rundor).
 */
export function determineWinners(
  players: readonly { readonly id: string; readonly total: number; readonly roundsPlayed: number }[],
): string[] | null {
  if (players.length === 0 || players.some((p) => p.roundsPlayed < ROUNDS_PER_PLAYER)) return null;
  const best = Math.max(...players.map((p) => p.total));
  return players.filter((p) => p.total === best).map((p) => p.id);
}

function deriveState(setup: MatchSetup, events: readonly MatchEvent[], core: Core): MatchState {
  const players: PlayerState[] = setup.players.map((ref, i) => {
    const rounds = evaluateRounds(core.inputs[i]!);
    return { id: ref.id, name: ref.name, rounds, total: rounds.reduce((s, r) => s + r.score, 0) };
  });
  const current = currentIndex(core.inputs);
  const finished = current === null;
  const winners =
    determineWinners(players.map((p) => ({ id: p.id, total: p.total, roundsPlayed: p.rounds.length }))) ?? [];
  return {
    setup,
    events,
    players,
    currentPlayerIndex: current,
    roundNumber: current === null ? null : core.inputs[current]!.length + 1,
    turn: finished ? null : core.turn,
    inputMode: finished ? 'normal' : core.inputMode,
    suggestedTarget: current === null ? null : suggestTarget(freeFieldsOf(core.inputs[current]!)),
    finished,
    winners,
    error: null,
  };
}

function coreOf(state: MatchState): Core {
  return {
    inputs: state.players.map((p) => p.rounds.map((r) => r.input)),
    turn: state.turn ?? EMPTY_TURN,
    inputMode: state.inputMode,
  };
}

/** Räknar fram matchens tillstånd ur setup och händelselogg. Kastar fel vid ogiltig logg. */
export function replay(setup: MatchSetup, events: readonly MatchEvent[]): MatchState {
  validateSetup(setup);
  let core: Core = { inputs: setup.players.map(() => []), turn: EMPTY_TURN, inputMode: 'normal' };
  for (const e of events) core = applyEvent(setup, core, e);
  return deriveState(setup, events, core);
}

/** Ny match med deltagarna i startordning. */
export function createMatch(setup: MatchSetup): MatchState {
  return replay(setup, []);
}

/**
 * Reducern. Ogiltiga åtgärder ändrar inget utom `error`.
 * - undo: tar bort senaste händelsen.
 * - removeLastDart: tar bort senaste pilen och alla händelser efter den.
 */
export function matchReducer(state: MatchState, action: MatchAction): MatchState {
  try {
    if (action.type === 'undo') {
      if (state.events.length === 0) throw new RuleError('Inget att ångra');
      return replay(state.setup, state.events.slice(0, -1));
    }
    if (action.type === 'removeLastDart') {
      let i = state.events.length - 1;
      while (i >= 0 && state.events[i]!.type !== 'addDart') i--;
      if (i < 0) throw new RuleError('Ingen pil att ångra');
      return replay(state.setup, state.events.slice(0, i));
    }
    const core = applyEvent(state.setup, coreOf(state), action);
    return deriveState(state.setup, [...state.events, action], core);
  } catch (e) {
    if (e instanceof Error) return { ...state, error: e.message };
    throw e;
  }
}

/** Lediga fält för spelaren på tur (tom lista när matchen är slut). */
export function currentFreeFields(state: MatchState): Field[] {
  if (state.currentPlayerIndex === null) return [];
  return freeFieldsOf(state.players[state.currentPlayerIndex]!.rounds.map((r) => r.input));
}

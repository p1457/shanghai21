// Typer för spellogiken i Shanghai 21. Allt är rena data som går att serialisera till JSON.

/** Sektion på tavlan, 1–20. */
export type Section =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
  | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;

/** Multiplikator: singel, dubbel, trippel. */
export type Mult = 'S' | 'D' | 'T';

/** En pil. Bull i en vanlig runda räknas som miss (regler 1.3). */
export type Dart =
  | { readonly section: Section; readonly mult: Mult }
  | { readonly section: 'bull'; readonly mult: 'bull' | 'bullseye' }
  | { readonly section: 'miss' };

/** Ett fält i protokollet: siffrorna 1–20 eller Stege. */
export type Field = Section | 'stege';

/** Exakt tre pilar (en vanlig runda eller en stegeomgång). */
export type Throw3 = readonly [Dart, Dart, Dart];

/**
 * Indata för en avslutad runda.
 * - normal: tre pilar och valt fält. Finns inga lagliga fält är valet en strykning
 *   (fältet får 0), och då får fältet vara vilket ledigt fält som helst, Stege inräknat.
 * - stege: omgångar om 3 pilar, där omgång 1 är rundans tre första pilar. Beslutet
 *   stanna/fortsätt framgår av omgångarna: fler omgångar efter en lyckad omgång 1–6
 *   betyder "fortsätt", och att listan tar slut efter en lyckad omgång betyder "stanna".
 */
export type RoundInput =
  | { readonly kind: 'normal'; readonly darts: Throw3; readonly field: Field }
  | { readonly kind: 'stege'; readonly omgangar: readonly Throw3[] };

export interface RoundStats {
  /** Markeringar (S=1, D=2, T=3, bull 1, bullseye 2). */
  readonly marks: number;
  readonly hits: number;
  readonly darts: number;
}

export interface RoundResult {
  readonly input: RoundInput;
  readonly field: Field;
  readonly score: number;
  /** Shanghai-bonusen delades ut. */
  readonly shanghai: boolean;
  /** Rundan ströks (0 poäng utan lagligt val). */
  readonly struck: boolean;
  readonly stats: RoundStats;
}

export interface PlayerRef {
  readonly id: string;
  readonly name: string;
}

export interface PlayerState extends PlayerRef {
  /** Avslutade rundor i spelordning. */
  readonly rounds: readonly RoundResult[];
  readonly total: number;
}

export type InputMode = 'normal' | 'stege';

/** Pågående tur för spelaren på tur. */
export type TurnState =
  | { readonly phase: 'throwing'; readonly darts: readonly Dart[] }
  | {
      readonly phase: 'choosing';
      readonly darts: Throw3;
      /** Lagliga fält. Tom lista betyder att spelaren måste stryka. */
      readonly legal: readonly Field[];
      readonly mustStrike: boolean;
    }
  | {
      readonly phase: 'stege';
      /** Avslutade omgångar (alla giltiga). */
      readonly omgangar: readonly Throw3[];
      /** Pilar i pågående omgång. */
      readonly current: readonly Dart[];
      /** true när en omgång är klar och spelaren ska välja stanna eller fortsätta. */
      readonly awaitingDecision: boolean;
    };

export interface MatchSetup {
  /** Deltagare i startordning. */
  readonly players: readonly PlayerRef[];
}

export type MatchEvent =
  | { readonly type: 'addDart'; readonly dart: Dart }
  | { readonly type: 'chooseField'; readonly field: Field }
  | { readonly type: 'strike'; readonly field: Field }
  | { readonly type: 'enterStegeMode' }
  | { readonly type: 'exitStegeMode' }
  | { readonly type: 'stegeContinue' }
  | { readonly type: 'stegeStop' }
  | {
      readonly type: 'editRound';
      readonly playerId: string;
      readonly roundIndex: number;
      readonly input: RoundInput;
    };

export type MatchAction =
  | MatchEvent
  /** Ångrar senaste händelsen. */
  | { readonly type: 'undo' }
  /** Ångrar senaste pilen och allt som hänt efter den. */
  | { readonly type: 'removeLastDart' };

export interface MatchState {
  readonly setup: MatchSetup;
  /** Händelselogg. Allt nedan räknas fram ur setup + events. */
  readonly events: readonly MatchEvent[];
  readonly players: readonly PlayerState[];
  /** Index i players för spelaren på tur, eller null när matchen är slut. */
  readonly currentPlayerIndex: number | null;
  /** Aktuell runda (1–21) för spelaren på tur, eller null när matchen är slut. */
  readonly roundNumber: number | null;
  readonly turn: TurnState | null;
  readonly inputMode: InputMode;
  /** Föreslaget mål: lägsta lediga siffra för spelaren på tur (bara en hjälp). */
  readonly suggestedTarget: Field | null;
  readonly finished: boolean;
  /** Vinnarnas id (flera vid delad vinst). Tom tills matchen är slut. */
  readonly winners: readonly string[];
  /** Felmeddelande från senaste ogiltiga åtgärd, annars null. */
  readonly error: string | null;
}

export const SECTIONS: readonly Section[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
];

export const ALL_FIELDS: readonly Field[] = [...SECTIONS, 'stege'];

export const ROUNDS_PER_PLAYER = 21;
export const MAX_PLAYERS = 8;

export function multValue(mult: Mult): 1 | 2 | 3 {
  return mult === 'S' ? 1 : mult === 'D' ? 2 : 3;
}

export function isSection(value: unknown): value is Section {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 20;
}

export function isSectionDart(dart: Dart): dart is { section: Section; mult: Mult } {
  return dart.section !== 'miss' && dart.section !== 'bull';
}

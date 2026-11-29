// Datatyper för lagring och statistik (kontraktet mot UI:t).
import type { MatchEvent, MatchSetup } from '../game/index.ts';

export interface PlayerProfile {
  id: string;
  name: string;
  color: string;
  createdAt: number;
  archived: boolean;
}

export interface Settings {
  theme: 'pub' | 'ljust';
  sound: boolean;
  effects: boolean;
  vibration: boolean;
  undoLeft: boolean;
  keepAwake: boolean;
}

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  theme: 'pub',
  sound: true,
  effects: true,
  vibration: true,
  undoLeft: false,
  keepAwake: true,
});

export interface SavedMatch {
  id: string;
  setup: MatchSetup;
  events: MatchEvent[];
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
}

export interface NumberStats {
  hitPercent: number | null;
  mpr: number | null;
  /** Snittpoäng för rundor där siffran var valt fält (strykningar inräknade). */
  avgScore: number | null;
}

export interface StegeStats {
  /** Antal stegerundor (kastade stegar). En struken stege räknas inte som försök. */
  attempts: number;
  avgScore: number | null;
  hitPercent: number | null;
  mpr: number | null;
  /** Andel försök med poäng > 0, i procent. Tillägg till kontraktet. */
  successRate: number | null;
}

export interface PlayerStatsSummary {
  playerId: string;
  /** Profilens namn, annars namnet i senaste matchen. Tillägg till kontraktet. */
  name: string;
  /** Alla avslutade matcher, enspelarmatcher inräknade. */
  matches: number;
  /** Matcher med minst 2 spelare (underlag för vinster och vinstprocent). Tillägg. */
  versusMatches: number;
  /** Vinster i matcher med minst 2 spelare. Delad vinst räknas som vinst. */
  wins: number;
  /** wins / versusMatches i procent. */
  winRate: number | null;
  /** Snitt av matchernas totalpoäng. */
  avgScore: number | null;
  bestScore: number | null;
  /** Poäng per runda. */
  avgPerRound: number | null;
  mpr: number | null;
  hitPercent: number | null;
  shanghais: number;
  /** Högsta stegepoäng. */
  bestStege: number | null;
  /** Längsta lyckade stege i antal pilar (poäng > 0). Tillägg. */
  longestStege: number | null;
  perNumber: Record<number, NumberStats>;
  stege: StegeStats;
}

export interface HeadToHead {
  a: string;
  b: string;
  /** Matcher med minst 2 spelare där båda deltog. */
  matches: number;
  /** Högre totalpoäng än den andra i mötet. */
  winsA: number;
  winsB: number;
  /** Lika totalpoäng. */
  draws: number;
  /** Snitt av totalpoängen i mötena. Tillägg. */
  avgScoreA: number | null;
  avgScoreB: number | null;
  /** Utfall i mötena, senaste först. Tillägg. */
  recent: ('A' | 'B' | 'draw')[];
}

export interface ProgressPoint {
  matchId: string;
  date: number;
  score: number;
  mpr: number | null;
  hitPercent: number | null;
}

export interface ImportResult {
  players: number;
  matches: number;
}

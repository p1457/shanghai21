// Statistik räknas alltid fram ur historiken (setup + händelser) med src/game.
// Inget cachat värde är sanningskälla.
import {
  SECTIONS,
  average,
  hitPercent,
  mpr,
  replay,
  sumRounds,
  type MatchState,
  type PlayerState,
  type RoundResult,
} from '../game/index.ts';
import { getDb } from './db.ts';
import type { HeadToHead, NumberStats, PlayerProfile, PlayerStatsSummary, ProgressPoint, SavedMatch } from './types.ts';

export interface ReplayedMatch {
  saved: SavedMatch;
  state: MatchState;
}

/** Spelar om matcher. Korrupta eller ofärdiga matcher hoppas över. Äldst först. */
export function replayAll(matches: readonly SavedMatch[]): ReplayedMatch[] {
  const out: ReplayedMatch[] = [];
  for (const saved of matches) {
    try {
      const state = replay(saved.setup, saved.events);
      if (state.finished) out.push({ saved, state });
    } catch {
      // Hoppa över en trasig post så att resten av statistiken fungerar.
    }
  }
  return out.sort((a, b) => (a.saved.finishedAt ?? 0) - (b.saved.finishedAt ?? 0));
}

async function loadHistory(): Promise<ReplayedMatch[]> {
  return replayAll(await (await getDb()).getAll('matches'));
}

const isVersus = (m: ReplayedMatch) => m.state.players.length >= 2;
const playerIn = (m: ReplayedMatch, id: string): PlayerState | undefined => m.state.players.find((p) => p.id === id);
const mean = (xs: readonly number[]) => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);
const maxOrNull = (xs: readonly number[]) => (xs.length === 0 ? null : Math.max(...xs));

/** Beräknar sammanfattningen för en spelare ur redan omspelade matcher. */
/** `profileName` vinner över namnet i matcherna (spelaren kan ha bytt namn). */
export function summarize(playerId: string, history: readonly ReplayedMatch[], profileName = ''): PlayerStatsSummary {
  let matches = 0, versusMatches = 0, wins = 0;
  let name = '';
  const totals: number[] = [];
  const rounds: RoundResult[] = [];
  for (const m of history) {
    const p = playerIn(m, playerId);
    if (!p) continue;
    matches++;
    name = p.name || name; // senaste matchens namn
    totals.push(p.total);
    rounds.push(...p.rounds);
    if (isVersus(m)) {
      versusMatches++;
      if (m.state.winners.includes(playerId)) wins++;
    }
  }
  const all = sumRounds(rounds);

  const perNumber: Record<number, NumberStats> = {};
  for (const n of SECTIONS) {
    const t = sumRounds(rounds.filter((r) => r.field === n));
    perNumber[n] = { hitPercent: hitPercent(t), mpr: mpr(t), avgScore: average(t) };
  }

  const stegeRounds = rounds.filter((r) => r.field === 'stege' && r.input.kind === 'stege');
  const st = sumRounds(stegeRounds);
  const successful = stegeRounds.filter((r) => r.score > 0);

  return {
    playerId,
    name: profileName || name,
    matches,
    versusMatches,
    wins,
    winRate: versusMatches === 0 ? null : (wins / versusMatches) * 100,
    avgScore: mean(totals),
    bestScore: maxOrNull(totals),
    avgPerRound: average(all),
    mpr: mpr(all),
    hitPercent: hitPercent(all),
    shanghais: all.shanghais,
    bestStege: maxOrNull(stegeRounds.map((r) => r.score)),
    longestStege: maxOrNull(successful.map((r) => r.stats.darts)),
    perNumber,
    stege: {
      attempts: stegeRounds.length,
      avgScore: average(st),
      hitPercent: hitPercent(st),
      mpr: mpr(st),
      successRate: stegeRounds.length === 0 ? null : (successful.length / stegeRounds.length) * 100,
    },
  };
}

export async function getPlayerStats(playerId: string): Promise<PlayerStatsSummary> {
  const db = await getDb();
  const [history, profile] = await Promise.all([loadHistory(), db.get('players', playerId)]);
  return summarize(playerId, history, profile?.name ?? '');
}

/** Sorterar på vinster, sedan snittpoäng (saknat snitt sist), sedan namn. */
export function compareLeaderboard(a: PlayerStatsSummary, b: PlayerStatsSummary): number {
  return (
    b.wins - a.wins ||
    (b.avgScore ?? -Infinity) - (a.avgScore ?? -Infinity) ||
    a.name.localeCompare(b.name, 'sv')
  );
}

/**
 * Topplista: alla aktiva spelare, plus arkiverade spelare som har matcher.
 * Sorterad på vinster, sedan snittpoäng.
 */
export async function getLeaderboard(): Promise<PlayerStatsSummary[]> {
  const db = await getDb();
  const [history, profiles] = await Promise.all([loadHistory(), db.getAll('players')]);
  return profiles
    .map((p: PlayerProfile) => ({ profile: p, s: summarize(p.id, history, p.name) }))
    .filter(({ profile, s }) => !profile.archived || s.matches > 0)
    .map(({ s }) => s)
    .sort(compareLeaderboard);
}

/** Inbördes möten: matcher med minst 2 spelare där båda deltog. Högst totalpoäng vinner mötet. */
export function headToHead(a: string, b: string, history: readonly ReplayedMatch[]): HeadToHead {
  let winsA = 0, winsB = 0, draws = 0;
  const scoresA: number[] = [];
  const scoresB: number[] = [];
  const outcomes: HeadToHead['recent'] = [];
  if (a !== b) {
    for (const m of history) {
      if (!isVersus(m)) continue;
      const pa = playerIn(m, a);
      const pb = playerIn(m, b);
      if (!pa || !pb) continue;
      scoresA.push(pa.total);
      scoresB.push(pb.total);
      if (pa.total > pb.total) { winsA++; outcomes.push('A'); }
      else if (pb.total > pa.total) { winsB++; outcomes.push('B'); }
      else { draws++; outcomes.push('draw'); }
    }
  }
  return {
    a,
    b,
    matches: scoresA.length,
    winsA,
    winsB,
    draws,
    avgScoreA: mean(scoresA),
    avgScoreB: mean(scoresB),
    recent: outcomes.reverse(),
  };
}

export async function getHeadToHead(a: string, b: string): Promise<HeadToHead> {
  return headToHead(a, b, await loadHistory());
}

/** Utveckling: en punkt per avslutad match, äldst först. Enspelarmatcher ingår. */
export function progress(playerId: string, history: readonly ReplayedMatch[]): ProgressPoint[] {
  const out: ProgressPoint[] = [];
  for (const m of history) {
    const p = playerIn(m, playerId);
    if (!p) continue;
    const t = sumRounds(p.rounds);
    out.push({ matchId: m.saved.id, date: m.saved.finishedAt ?? m.saved.updatedAt, score: p.total, mpr: mpr(t), hitPercent: hitPercent(t) });
  }
  return out;
}

export async function getProgress(playerId: string): Promise<ProgressPoint[]> {
  return progress(playerId, await loadHistory());
}

// @vitest-environment node
// Testfall T01–T75 (inkl. T65b) från docs/regler.md avsnitt 8.
// Varje fall körs både mot de rena funktionerna och genom match-reducern.
import { describe, expect, it } from 'vitest';
import { createMatch, determineWinners, matchReducer } from './match.ts';
import { parseField, parseOmgangar, parseThrow } from './notation.ts';
import { evaluateRound } from './round.ts';
import { autoChoice, canStrike, isStartStege, legalFields, validateStege } from './scoring.ts';
import { formatAverage, formatMpr, formatPercent, playerStats } from './stats.ts';
import { lastRound, matchWithFree, parseFree, playStege, run, throwDarts } from './testHelpers.ts';
import { ALL_FIELDS, type Field, type MatchAction, type MatchState, type RoundInput } from './types.ts';

const fields = (list: string): Field[] =>
  list === '∅' ? [] : ALL_FIELDS.filter((f) => list.split(',').map(parseField).includes(f));

// ---------- 8.1 och 8.2: vanliga rundor, Shanghai, lagliga val, strykning ----------

interface NormalRow {
  id: string;
  free: string;
  kast: string;
  /** Spelarens val: en siffra, "stryk X" eller tomt. */
  val?: string;
  score?: number;
  legal?: string;
  /** Automatiskt utfall efter tre pilar. */
  auto?: 'choose' | 'strike' | 'stege';
  shanghai?: boolean;
}

// T03–T10: bara en träffad siffra, så valet sker automatiskt (regler 2.3).
const normalRows: NormalRow[] = [
  { id: 'T01', free: 'alla', kast: 'S20, T20, S5', val: '20', score: 80 },
  { id: 'T02', free: 'alla', kast: 'S20, T20, S5', val: '5', score: 5 },
  { id: 'T03', free: 'alla', kast: 'T19, M, T19', auto: 'choose', val: '19', score: 114 },
  { id: 'T04', free: 'alla', kast: 'D7, D7, D7', auto: 'choose', val: '7', score: 42, shanghai: false },
  { id: 'T05', free: 'alla', kast: 'S3, S3, S3', auto: 'choose', val: '3', score: 9, shanghai: false },
  { id: 'T06', free: 'alla', kast: 'S5, D5, D5', auto: 'choose', val: '5', score: 25, shanghai: false },
  { id: 'T07', free: 'alla', kast: 'S1, M, M', legal: '1', auto: 'choose', val: '1', score: 1 },
  { id: 'T08', free: 'alla', kast: 'S20, D20, T20', auto: 'choose', val: '20', score: 170, shanghai: true },
  { id: 'T09', free: 'alla', kast: 'T1, S1, D1', auto: 'choose', val: '1', score: 56, shanghai: true },
  { id: 'T10', free: 'alla', kast: 'D12, T12, S12', auto: 'choose', val: '12', score: 122, shanghai: true },
  { id: 'T11', free: 'alla utom 20', kast: 'S20, D20, T20', legal: '∅', val: 'stryk 7', score: 0, shanghai: false },
  { id: 'T12', free: 'alla utom 20', kast: 'S20, D20, S5', legal: '5', auto: 'choose', val: '5', score: 5 },
  { id: 'T13', free: 'alla', kast: 'S20, T20, S5', legal: '5,20' },
  { id: 'T14', free: 'alla utom 20', kast: 'S20, S5, M', legal: '5', auto: 'choose', val: '5', score: 5 },
  { id: 'T15', free: 'alla', kast: 'M, M, M', legal: '∅' },
  { id: 'T16', free: 'alla utom 20, 5', kast: 'S20, T20, S5', legal: '∅' },
  { id: 'T17', free: 'alla', kast: 'M, M, M', legal: '∅', val: 'stryk stege', score: 0 },
  { id: 'T18', free: 'alla', kast: 'S20, S1, S18', legal: '1,18,20,stege' },
  { id: 'T19', free: 'alla utom 20, 1, 18', kast: 'S20, S1, S18', legal: 'stege', auto: 'stege' },
  { id: 'T20', free: 'alla utom 20, 1, 18, stege', kast: 'S20, S1, S18', legal: '∅' },
  { id: 'T21', free: 'alla', kast: 'S20, S1, M', legal: '1,20' },
  { id: 'T22', free: 'endast 7', kast: 'S8, S9, M', legal: '∅', auto: 'strike', val: 'stryk 7', score: 0 },
  { id: 'T23', free: 'endast 7', kast: 'D7, S9, M', legal: '7', auto: 'choose', val: '7', score: 14 },
  { id: 'T24', free: 'endast stege', kast: 'S20, S1, S4', legal: '∅', auto: 'strike', val: 'stryk stege', score: 0 },
  { id: 'T25', free: 'alla', kast: 'T20, S1, D18', legal: '1,18,20,stege', val: '20', score: 60 },
];

function parseVal(val: string): { field: Field; strike: boolean } {
  const strike = val.startsWith('stryk ');
  return { field: parseField(strike ? val.slice(6) : val), strike };
}

describe('8.1–8.2 vanliga rundor, Shanghai, lagliga val och strykning', () => {
  describe.each(normalRows)('$id', (row) => {
    const free = parseFree(row.free);
    const darts = parseThrow(row.kast);

    it('rena funktioner', () => {
      if (row.legal !== undefined) {
        expect(legalFields(darts, free)).toEqual(fields(row.legal));
        expect(canStrike(darts, free)).toBe(row.legal === '∅');
      }
      const auto = autoChoice(darts, free);
      if (row.auto === 'stege') expect(auto).toEqual({ type: 'choose', field: 'stege' });
      else if (row.auto) expect(auto).toEqual({ type: row.auto, field: parseVal(row.val!).field });
      else expect(auto).toBeNull();

      if (row.val !== undefined && row.score !== undefined) {
        const { field, strike } = parseVal(row.val);
        const r = evaluateRound({ kind: 'normal', darts, field }, free);
        expect(r.score).toBe(row.score);
        expect(r.struck).toBe(strike);
        if (row.shanghai !== undefined) expect(r.shanghai).toBe(row.shanghai);
      }
    });

    it('genom match-reducern', () => {
      let s = matchWithFree(free);
      expect(s.error).toBeNull();
      const before = s.players[0]!.rounds.length;
      s = throwDarts(s, row.kast);

      if (row.auto === 'stege') {
        expect(s.turn).toMatchObject({ phase: 'stege', awaitingDecision: true });
        expect(s.inputMode).toBe('stege');
        return;
      }
      if (row.auto) {
        expect(s.players[0]!.rounds.length).toBe(before + 1);
      } else {
        expect(s.turn?.phase).toBe('choosing');
        if (s.turn?.phase === 'choosing' && row.legal !== undefined) {
          expect(s.turn.legal).toEqual(fields(row.legal));
          expect(s.turn.mustStrike).toBe(row.legal === '∅');
        }
        if (row.val === undefined) return;
        const { field, strike } = parseVal(row.val);
        s = run(s, strike ? { type: 'strike', field } : { type: 'chooseField', field });
      }
      const r = lastRound(s);
      expect(r.field).toBe(parseVal(row.val!).field);
      expect(r.score).toBe(row.score);
      if (row.shanghai !== undefined) expect(r.shanghai).toBe(row.shanghai);
    });
  });

  it('T15/T16: strykning tillåten på alla lediga fält', () => {
    for (const [spec, kast] of [['alla', 'M, M, M'], ['alla utom 20, 5', 'S20, T20, S5']] as const) {
      const free = parseFree(spec);
      for (const field of free) {
        const s = run(throwDarts(matchWithFree(free), kast), { type: 'strike', field });
        expect(lastRound(s)).toMatchObject({ field, score: 0, struck: true });
      }
    }
  });

  it('T17: struken Stege blir upptagen', () => {
    const s = run(throwDarts(createMatch({ players: [{ id: 'A', name: 'A' }] }), 'M, M, M'), {
      type: 'strike',
      field: 'stege',
    });
    expect(lastRound(s)).toMatchObject({ field: 'stege', score: 0, struck: true });
    expect(matchReducerError(s, { type: 'enterStegeMode' })).toBeTruthy();
  });

  it('strykning avvisas när lagliga val finns (T13) och val utanför lagliga avvisas', () => {
    const s = throwDarts(createMatch({ players: [{ id: 'A', name: 'A' }] }), 'S20, T20, S5');
    expect(s.turn?.phase).toBe('choosing');
    expect(matchReducerError(s, { type: 'strike', field: 7 })).toBeTruthy();
    expect(matchReducerError(s, { type: 'chooseField', field: 7 })).toBeTruthy();
  });
});

function matchReducerError(s: MatchState, a: MatchAction): string | null {
  const next = matchReducer(s, a);
  expect(next.players).toBe(s.players);
  return next.error;
}

// ---------- 8.3 Stege, start ----------

interface StegeRow {
  id: string;
  kast: string;
  val: string;
  score: number;
}

const startRows: StegeRow[] = [
  { id: 'T26', kast: '20, 1, 18', val: 'Stege, stanna', score: 30 },
  { id: 'T27', kast: 'T1, S18, D20', val: 'Stege, stanna', score: 30 },
  { id: 'T28', kast: '5, 20, 1', val: 'Stege, stanna', score: 30 },
  { id: 'T29', kast: '12, 5, 20', val: 'Stege, stanna', score: 30 },
];

const noStartRows: { id: string; kast: string; legal: string }[] = [
  { id: 'T30', kast: '20, 1, 4', legal: '1,4,20' },
  { id: 'T31', kast: '20, 20, 1', legal: '1,20' },
  { id: 'T32', kast: '20, 1, M', legal: '1,20' },
  { id: 'T33', kast: '20, 1, B', legal: '1,20' },
  { id: 'T34', kast: '20, 18, 4', legal: '4,18,20' },
];

// ---------- 8.4 och 8.5 Stege, förlängning och omgång 7 ----------

const extRows: StegeRow[] = [
  { id: 'T35', kast: '20,1,18 | 4,13,6', val: 'fortsätt, stanna', score: 66 },
  { id: 'T36', kast: '20,1,18 | 6,4,13', val: 'fortsätt, stanna', score: 66 },
  { id: 'T37', kast: '20,1,18 | 5,12,9', val: 'fortsätt, stanna', score: 66 },
  { id: 'T38', kast: '20,1,18 | 5,4,13', val: 'fortsätt, stanna', score: 66 },
  { id: 'T39', kast: '9,12,5 | 1,20,18', val: 'fortsätt, stanna', score: 66 },
  { id: 'T40', kast: 'T20,D1,S18 | T4,D13,S6', val: 'fortsätt, stanna', score: 66 },
  { id: 'T41', kast: '20,1,18 | 4,13,13', val: 'fortsätt', score: 0 },
  { id: 'T42', kast: '20,1,18 | 4,13,1', val: 'fortsätt', score: 0 },
  { id: 'T43', kast: '20,1,18 | 4,13,M', val: 'fortsätt', score: 0 },
  { id: 'T44', kast: '20,1,18 | 4,6,10', val: 'fortsätt', score: 0 },
  { id: 'T45', kast: '20,1,18 | 13,6,10', val: 'fortsätt', score: 0 },
  { id: 'T46', kast: '20,1,18 | 4,13,B', val: 'fortsätt', score: 0 },
  { id: 'T47', kast: '20,1,18 | 4,13,6 | 10,15,2', val: 'fortsätt, fortsätt, stanna', score: 108 },
  { id: 'T48', kast: '20,1,18 | 4,13,6 | 10,15,M', val: 'fortsätt, fortsätt', score: 0 },
  { id: 'T49', kast: '20,1,18 | 4,13,6 | 10,15,2 | 17,3,19', val: 'fortsätt ×3, stanna', score: 156 },
  { id: 'T50', kast: '20,1,18 | 4,13,6 | 10,15,2 | 17,3,19 | 7,16,8', val: 'fortsätt ×4, stanna', score: 210 },
  {
    id: 'T51',
    kast: '20,1,18 | 4,13,6 | 10,15,2 | 17,3,19 | 7,16,8 | 11,14,5',
    val: 'fortsätt ×5, stanna',
    score: 270,
  },
  { id: 'T52', kast: '20,1,18 | 4,13,6 | 10,15,2 | 17,3,19 | 7,16,8 | 11,9,5', val: 'fortsätt ×5', score: 0 },
];

const T51_BASE = '20,1,18 | 4,13,6 | 10,15,2 | 17,3,19 | 7,16,8 | 11,14,5';
const om7Rows: StegeRow[] = [
  { id: 'T53', kast: `${T51_BASE} | 9, 12, B`, val: 'fortsätt ×6', score: 336 },
  { id: 'T54', kast: `${T51_BASE} | B, 12, 9`, val: 'fortsätt ×6', score: 336 },
  { id: 'T55', kast: `${T51_BASE} | 9, 12, M`, val: 'fortsätt ×6', score: 0 },
  { id: 'T56', kast: `${T51_BASE} | 9, 12, 20`, val: 'fortsätt ×6', score: 0 },
  { id: 'T57', kast: `${T51_BASE} | 9, B, 14`, val: 'fortsätt ×6', score: 0 },
  { id: 'T58', kast: `${T51_BASE} | 9, B, B`, val: 'fortsätt ×6', score: 0 },
];

/** Antal "fortsätt" i val-kolumnen, t.ex. "fortsätt ×3, stanna" -> 3. */
function continues(val: string): number {
  let n = 0;
  for (const part of val.split(',').map((p) => p.trim())) {
    const m = /^fortsätt(?: ×(\d+))?$/.exec(part);
    if (m) n += m[1] ? Number(m[1]) : 1;
  }
  return n;
}

describe('8.3–8.5 stege', () => {
  it('T51: de saknade sektionerna efter omgång 6 är {9, 12}', () => {
    const v = validateStege(parseOmgangar(T51_BASE));
    expect(v.status).toBe('kanFortsatta');
    expect(v.completed).toBe(6);
    expect(ALL_FIELDS.filter((f) => f !== 'stege' && !v.sections.includes(f))).toEqual([9, 12]);
  });

  describe.each([...startRows, ...extRows, ...om7Rows])('$id', (row) => {
    const omgangar = parseOmgangar(row.kast);
    const stop = row.val.includes('stanna');

    it('val-kolumnen stämmer med antalet omgångar', () => {
      expect(continues(row.val)).toBe(omgangar.length - 1);
    });

    it('rena funktioner', () => {
      const input: RoundInput = { kind: 'stege', omgangar };
      const r = evaluateRound(input, ALL_FIELDS);
      expect(r.score).toBe(row.score);
      const v = validateStege(omgangar);
      if (row.score === 0) expect(v.status).toBe('misslyckad');
      else expect(v.status).toBe(omgangar.length === 7 ? 'komplett' : 'kanFortsatta');
    });

    it('genom match-reducern', () => {
      const s = playStege(createMatch({ players: [{ id: 'A', name: 'A' }] }), row.kast, stop);
      expect(s.players[0]!.rounds).toHaveLength(1);
      expect(lastRound(s)).toMatchObject({ field: 'stege', score: row.score });
      expect(s.inputMode).toBe('normal');
    });
  });

  describe.each(noStartRows)('$id: ingen startstege', (row) => {
    it('Stege är inget lagligt val', () => {
      const darts = parseThrow(row.kast);
      expect(isStartStege(darts)).toBe(false);
      expect(legalFields(darts, ALL_FIELDS)).toEqual(fields(row.legal));
      const s = throwDarts(createMatch({ players: [{ id: 'A', name: 'A' }] }), row.kast);
      expect(matchReducer(s, { type: 'chooseField', field: 'stege' }).error).toBeTruthy();
    });
  });
});

// ---------- 8.6 MPR och träffprocent ----------

interface StatsRow {
  id: string;
  /** Vanlig runda: kast + val. Stege: kast med omgångar (stannar efter sista). */
  kast: string;
  val: string;
  marks: number;
  darts: number;
  hits: number;
  mpr: string;
  pct: string;
  score?: number;
}

const statsRows: StatsRow[] = [
  { id: 'T59', kast: 'S20, T20, S5', val: '20', marks: 4, darts: 3, hits: 2, mpr: '4,00', pct: '66,7 %' },
  { id: 'T60', kast: 'S20, T20, S5', val: '5', marks: 1, darts: 3, hits: 1, mpr: '1,00', pct: '33,3 %' },
  { id: 'T61', kast: 'S20, D20, T20', val: '20', marks: 6, darts: 3, hits: 3, mpr: '6,00', pct: '100,0 %' },
  { id: 'T62', kast: 'T20, T20, T20', val: '20', marks: 9, darts: 3, hits: 3, mpr: '9,00', pct: '100,0 %' },
  { id: 'T63', kast: 'M, M, M', val: 'stryk 7', marks: 0, darts: 3, hits: 0, mpr: '0,00', pct: '0,0 %' },
  // Bull i en vanlig runda räknas som miss (A6).
  { id: 'T64', kast: 'S20, B, S20', val: '20', marks: 2, darts: 3, hits: 2, mpr: '2,00', pct: '66,7 %' },
  {
    id: 'T65',
    kast: '20,1,18 | 4,13,6 | 10,15,2',
    val: 'stege',
    marks: 9, darts: 9, hits: 9, mpr: '3,00', pct: '100,0 %', score: 108,
  },
  { id: 'T65b', kast: 'T20,D1,S18', val: 'stege', marks: 6, darts: 3, hits: 3, mpr: '6,00', pct: '100,0 %', score: 30 },
  {
    id: 'T66',
    kast: '20,1,18 | 4,13,6 | 10,15,M',
    val: 'stege',
    marks: 6, darts: 9, hits: 6, mpr: '2,00', pct: '66,7 %', score: 0,
  },
  { id: 'T67', kast: '20,1,18 | 4,13,13', val: 'stege', marks: 3, darts: 6, hits: 3, mpr: '1,50', pct: '50,0 %', score: 0 },
  {
    id: 'T68',
    kast: `${T51_BASE} | 9, 12, B`,
    val: 'stege',
    marks: 21, darts: 21, hits: 21, mpr: '3,00', pct: '100,0 %', score: 336,
  },
];

const pct = (s: string) => s.replace(' %', ' %');

function playStatsRow(s: MatchState, row: StatsRow): MatchState {
  if (row.val === 'stege') {
    const stop = validateStege(parseOmgangar(row.kast)).status === 'kanFortsatta';
    return playStege(s, row.kast, stop);
  }
  s = throwDarts(s, row.kast);
  if (s.turn?.phase !== 'choosing') return s;
  const { field, strike } = parseVal(row.val);
  return run(s, strike ? { type: 'strike', field } : { type: 'chooseField', field });
}

describe('8.6 MPR och träffprocent', () => {
  describe.each(statsRows)('$id', (row) => {
    it('rundans statistik', () => {
      const s = playStatsRow(createMatch({ players: [{ id: 'A', name: 'A' }] }), row);
      const r = lastRound(s);
      expect(r.stats).toEqual({ marks: row.marks, darts: row.darts, hits: row.hits });
      if (row.score !== undefined) expect(r.score).toBe(row.score);
      const ps = playerStats(s.players[0]!);
      expect(formatMpr(ps.mpr)).toBe(row.mpr);
      expect(formatPercent(ps.hitPercent)).toBe(pct(row.pct));
    });
  });

  it('T69: match med 2 rundor (T59 + T65)', () => {
    let s = createMatch({ players: [{ id: 'A', name: 'A' }] });
    s = playStatsRow(s, statsRows.find((r) => r.id === 'T59')!);
    s = playStatsRow(s, statsRows.find((r) => r.id === 'T65')!);
    const ps = playerStats(s.players[0]!);
    expect(ps).toMatchObject({ marks: 13, darts: 12, hits: 11, points: 188, rounds: 2 });
    expect(ps.mpr).toBe(3.25);
    expect(formatMpr(ps.mpr)).toBe('3,25');
    expect(formatPercent(ps.hitPercent)).toBe(pct('91,7 %'));
    expect(formatAverage(ps.average)).toBe('94,0');
  });

  it('T70: match med 3 rundor (T61 + T63 + T66)', () => {
    let s = createMatch({ players: [{ id: 'A', name: 'A' }] });
    for (const id of ['T61', 'T63', 'T66']) s = playStatsRow(s, statsRows.find((r) => r.id === id)!);
    const ps = playerStats(s.players[0]!);
    expect(ps).toMatchObject({ marks: 12, darts: 15, hits: 9, points: 170, rounds: 3 });
    expect(formatMpr(ps.mpr)).toBe('2,40');
    expect(formatPercent(ps.hitPercent)).toBe(pct('60,0 %'));
    expect(formatAverage(ps.average)).toBe('56,7');
  });

  it('A13: inga pilar ger "–"', () => {
    const ps = playerStats({ rounds: [] });
    expect([formatMpr(ps.mpr), formatPercent(ps.hitPercent), formatAverage(ps.average)]).toEqual(['–', '–', '–']);
  });
});

// ---------- 8.7 Matchslut och vinnare ----------

describe('8.7 matchslut och vinnare', () => {
  const p = (id: string, total: number, roundsPlayed = 21) => ({ id, total, roundsPlayed });
  it.each([
    { id: 'T71', players: [p('A', 500), p('B', 480)], want: ['A'] },
    { id: 'T72', players: [p('A', 500), p('B', 500), p('C', 400)], want: ['A', 'B'] },
    { id: 'T73', players: [p('A', 450), p('B', 450), p('C', 450)], want: ['A', 'B', 'C'] },
    { id: 'T74', players: [p('A', 500), p('B', 480, 20)], want: null },
    { id: 'T75', players: [p('A', 300)], want: ['A'] },
  ])('$id', ({ players, want }) => {
    expect(determineWinners(players)).toEqual(want);
  });
});

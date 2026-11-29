// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseOmgangar, parseThrow } from './notation.ts';
import { evaluateRound } from './round.ts';
import { shanghaiSection, stegeScore, validateStege } from './scoring.ts';
import { perNumberTotals, sumRounds } from './stats.ts';
import { ALL_FIELDS } from './types.ts';

describe('scoring', () => {
  it.each([
    [0, 0],
    [1, 30],
    [2, 66],
    [3, 108],
    [4, 156],
    [5, 210],
    [6, 270],
    [7, 336],
  ])('stegeScore(%i) = %i (regler 3.7)', (k, want) => {
    expect(stegeScore(k)).toBe(want);
  });

  it('stegeScore avvisar ogiltigt antal omgångar', () => {
    expect(() => stegeScore(8)).toThrow();
    expect(() => stegeScore(-1)).toThrow();
  });

  it('validateStege hanterar pågående omgång och omöjlig indata', () => {
    expect(validateStege([])).toMatchObject({ status: 'ok', completed: 0 });
    const partial = [...parseOmgangar('20,1,18'), parseThrow('4, 13, 6').slice(0, 2)];
    expect(validateStege(partial)).toMatchObject({ status: 'ok', completed: 1 });
    expect(() => validateStege(parseOmgangar('20,1,18 | 4,13,M | 6,10,15'))).toThrow();
    expect(validateStege(parseOmgangar('20,1,4'))).toMatchObject({ status: 'misslyckad', failedAt: 0 });
  });

  it('shanghaiSection', () => {
    expect(shanghaiSection(parseThrow('T7, S7, D7'))).toBe(7);
    expect(shanghaiSection(parseThrow('S7, S7, D7'))).toBeNull();
  });

  it('evaluateRound avvisar olagliga rundor', () => {
    expect(() => evaluateRound({ kind: 'normal', darts: parseThrow('S20, M, M'), field: 5 }, ALL_FIELDS)).toThrow();
    expect(() =>
      evaluateRound({ kind: 'normal', darts: parseThrow('S20, S1, S18'), field: 'stege' }, ALL_FIELDS),
    ).toThrow();
    expect(() => evaluateRound({ kind: 'stege', omgangar: parseOmgangar('20,1,4') }, ALL_FIELDS)).toThrow();
  });

  it('perNumberTotals och antal Shanghai (A12, A14)', () => {
    const rounds = [
      evaluateRound({ kind: 'normal', darts: parseThrow('S20, D20, T20'), field: 20 }, ALL_FIELDS),
      evaluateRound({ kind: 'normal', darts: parseThrow('M, M, M'), field: 7 }, ALL_FIELDS),
      evaluateRound({ kind: 'stege', omgangar: parseOmgangar('20,1,18') }, ALL_FIELDS),
    ];
    const per = perNumberTotals(rounds);
    expect(per[20]).toEqual({ hits: 3, darts: 3 });
    expect(per[7]).toEqual({ hits: 0, darts: 3 });
    expect(per[1]).toEqual({ hits: 0, darts: 0 });
    expect(sumRounds(rounds)).toMatchObject({ shanghais: 1, points: 200, rounds: 3 });
  });
});

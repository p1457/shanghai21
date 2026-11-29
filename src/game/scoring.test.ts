// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseDart, parseOmgangar, parseThrow } from './notation.ts';
import { evaluateRound } from './round.ts';
import { shanghaiSection, stegeDartPoints, stegePoints, stegeRoundScore, validateStege } from './scoring.ts';
import { perNumberTotals, sumRounds } from './stats.ts';
import { ALL_FIELDS } from './types.ts';

describe('scoring', () => {
  it.each([
    ['S20', 20],
    ['D20', 40],
    ['T20', 60],
    ['M', 0],
    ['B', 25],
    ['BE', 50],
  ])('stegepilen %s är värd %i (regler 3.7)', (d, want) => {
    expect(stegeDartPoints(parseDart(d))).toBe(want);
  });

  it('stegens poäng är summan av pilarna i lyckade omgångar', () => {
    expect(stegePoints(parseOmgangar('T20,D1,S18'))).toBe(80);
    // En påbörjad omgång räknas inte i "Stanna"-värdet.
    expect(stegePoints([...parseOmgangar('20,1,18'), [parseDart('4')]])).toBe(39);
    expect(stegeRoundScore(parseOmgangar('20,1,18 | 4,13,6'))).toBe(62);
    // Misslyckad förlängning: hela stegen blir 0.
    expect(stegeRoundScore(parseOmgangar('T20,T1,T18 | 4,13,M'))).toBe(0);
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
    expect(sumRounds(rounds)).toMatchObject({ shanghais: 1, points: 209, rounds: 3 });
  });
});

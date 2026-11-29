// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createMatch, matchReducer, replay } from './match.ts';
import { parseDart, parseThrow } from './notation.ts';
import { lastRound, playStege, run, throwDarts } from './testHelpers.ts';
import { SECTIONS, type MatchState, type Section } from './types.ts';

const two = () =>
  createMatch({
    players: [
      { id: 'A', name: 'Anna' },
      { id: 'B', name: 'Bo' },
    ],
  });

/** En Shanghai på n (auto, eftersom n är enda träffade siffran). */
const shanghai = (s: MatchState, n: Section) => throwDarts(s, `S${n}, D${n}, T${n}`);

/** Stege som sista fält: startstegen är enda lagliga val och väljs automatiskt. */
const lastStege = (s: MatchState) => run(throwDarts(s, '20, 1, 18'), { type: 'stegeStop' });

describe('match-reducern', () => {
  it('startar med första spelaren i runda 1 och föreslår lägsta lediga siffra', () => {
    const s = two();
    expect(s).toMatchObject({
      currentPlayerIndex: 0,
      roundNumber: 1,
      finished: false,
      winners: [],
      inputMode: 'normal',
      suggestedTarget: 1,
      turn: { phase: 'throwing', darts: [] },
    });
  });

  it('avvisar ogiltig uppställning', () => {
    expect(() => createMatch({ players: [] })).toThrow();
    expect(() =>
      createMatch({ players: Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, name: `P${i}` })) }),
    ).toThrow();
    expect(() => createMatch({ players: [{ id: 'A', name: 'A' }, { id: 'A', name: 'B' }] })).toThrow();
  });

  it('spelar en hel match med 2 spelare, turbyte och vinnare', () => {
    let s = two();
    // Runda 1: A gör Shanghai på 1, B missar allt och stryker 1.
    s = shanghai(s, 1);
    expect(s.currentPlayerIndex).toBe(1);
    expect(s.roundNumber).toBe(1);
    s = run(throwDarts(s, 'M, M, M'), { type: 'strike', field: 1 });
    expect(s.currentPlayerIndex).toBe(0);
    expect(s.roundNumber).toBe(2);
    for (const n of SECTIONS.slice(1)) {
      s = shanghai(s, n);
      s = shanghai(s, n);
    }
    expect(s.players.map((p) => p.rounds.length)).toEqual([20, 20]);
    s = lastStege(s);
    expect(s.finished).toBe(false);
    s = lastStege(s);

    const full = SECTIONS.reduce((sum, n) => sum + 6 * n + 50, 0) + 39;
    expect(full).toBe(2299); // 20 Shanghai-rundor + stege 20+1+18
    expect(s.players.map((p) => p.total)).toEqual([2299, 2299 - 56]);
    expect(s).toMatchObject({ finished: true, winners: ['A'], currentPlayerIndex: null, turn: null });
    expect(matchReducer(s, { type: 'addDart', dart: parseDart('S1') }).error).toMatch(/slut/);
  });

  it('delad vinst vid lika poäng', () => {
    let s = two();
    for (const n of SECTIONS) {
      s = shanghai(s, n);
      s = shanghai(s, n);
    }
    s = lastStege(lastStege(s));
    expect(s.players.map((p) => p.total)).toEqual([2299, 2299]);
    expect(s.winners).toEqual(['A', 'B']);
  });

  it('ångrar i flera steg, även över turbyte', () => {
    let s = two();
    s = throwDarts(s, 'S1, M, M'); // auto: A får 1 på fältet 1, turen går till B
    expect(s.currentPlayerIndex).toBe(1);
    s = throwDarts(s, 'S2');

    s = run(s, { type: 'undo' });
    expect(s.currentPlayerIndex).toBe(1);
    expect(s.turn).toEqual({ phase: 'throwing', darts: [] });

    s = run(s, { type: 'undo' }); // tillbaka över turbytet
    expect(s.currentPlayerIndex).toBe(0);
    expect(s.players[0]!.rounds).toHaveLength(0);
    expect(s.turn).toEqual({ phase: 'throwing', darts: [parseDart('S1'), parseDart('M')] });

    s = run(s, { type: 'undo' }, { type: 'undo' });
    expect(s.turn).toEqual({ phase: 'throwing', darts: [] });
    expect(s.events).toHaveLength(0);
    expect(matchReducer(s, { type: 'undo' }).error).toBeTruthy();
  });

  it('removeLastDart tar bort fältvalet och den sista pilen', () => {
    let s = run(throwDarts(two(), 'S20, T20, S5'), { type: 'chooseField', field: 20 });
    expect(s.currentPlayerIndex).toBe(1);
    s = run(s, { type: 'removeLastDart' });
    expect(s.currentPlayerIndex).toBe(0);
    expect(s.turn).toEqual({ phase: 'throwing', darts: [parseDart('S20'), parseDart('T20')] });
  });

  it('ångra mitt i en stege räknar om från pilsekvensen (K16)', () => {
    let s = createMatch({ players: [{ id: 'A', name: 'A' }] });
    s = run(throwDarts(s, '20, 1, 18'), { type: 'chooseField', field: 'stege' }, { type: 'stegeContinue' });
    s = throwDarts(s, '4, 13, M'); // misslyckas -> 0
    expect(lastRound(s)).toMatchObject({ field: 'stege', score: 0 });
    s = run(s, { type: 'undo' }); // tar bort missen: stegen pågår igen
    expect(s.players[0]!.rounds).toHaveLength(0);
    expect(s.turn).toMatchObject({ phase: 'stege', current: [parseDart('4'), parseDart('13')] });
    s = run(throwDarts(s, '6'), { type: 'stegeStop' });
    expect(lastRound(s).score).toBe(62); // 20+1+18 + 4+13+6
  });

  it('stegeläget går att slå på och av innan rundans pilar är kastade', () => {
    let s = run(createMatch({ players: [{ id: 'A', name: 'A' }] }), { type: 'enterStegeMode' });
    expect(s.inputMode).toBe('stege');
    s = run(s, { type: 'exitStegeMode' });
    expect(s.inputMode).toBe('normal');
    s = run(s, { type: 'enterStegeMode' });
    s = throwDarts(s, '20, 1, 18');
    // Spelaren väljer fritt (regler 2.3): läget påverkar inte reglerna.
    expect(s.turn).toMatchObject({ phase: 'choosing', legal: [1, 18, 20, 'stege'] });
    s = run(s, { type: 'chooseField', field: 'stege' });
    expect(s.turn).toMatchObject({ phase: 'stege', awaitingDecision: true });
    expect(matchReducer(s, { type: 'addDart', dart: parseDart('4') }).error).toBeTruthy();
    expect(matchReducer(s, { type: 'exitStegeMode' }).error).toBeTruthy();
    s = run(s, { type: 'stegeStop' });
    expect(s.inputMode).toBe('normal');
    expect(matchReducer(s, { type: 'enterStegeMode' }).error).toMatch(/upptagen/);
  });

  it('stegen tar slut automatiskt efter omgång 7', () => {
    const s = playStege(
      createMatch({ players: [{ id: 'A', name: 'A' }] }),
      '20,1,18 | 4,13,6 | 10,15,2 | 17,3,19 | 7,16,8 | 11,14,5 | 9,12,BE',
      false,
    );
    expect(lastRound(s)).toMatchObject({ score: 260, stats: { marks: 22, darts: 21, hits: 21 } }); // 1–20 + bullseye 50
  });

  it('ogiltiga åtgärder ändrar inget utom error, och nästa giltiga åtgärd nollställer det', () => {
    const s0 = throwDarts(two(), 'S20, T20, S5');
    const bad = matchReducer(s0, { type: 'stegeStop' });
    expect(bad.error).toBeTruthy();
    expect(bad.events).toBe(s0.events);
    const ok = matchReducer(bad, { type: 'chooseField', field: 5 });
    expect(ok.error).toBeNull();
    expect(ok.players[0]!.total).toBe(5);
  });

  describe('rättning av tidigare runda', () => {
    const played = () => {
      let s = two();
      s = throwDarts(s, 'S1, M, M'); // A: 1
      s = throwDarts(s, 'S1, M, M'); // B: 1
      s = throwDarts(s, 'S2, M, M'); // A: 2
      return s;
    };

    it('räknar om poäng och statistik', () => {
      let s = played();
      s = run(s, {
        type: 'editRound',
        playerId: 'A',
        roundIndex: 0,
        input: { kind: 'normal', darts: parseThrow('S1, D1, T1'), field: 1 },
      });
      expect(s.players[0]!.rounds[0]).toMatchObject({ score: 56, shanghai: true, stats: { marks: 6, hits: 3 } });
      expect(s.players[0]!.total).toBe(58);
      expect(s.currentPlayerIndex).toBe(1); // turordningen påverkas inte
      s = run(s, { type: 'undo' });
      expect(s.players[0]!.total).toBe(3);
    });

    it('avvisar en rättning som gör en senare runda ogiltig', () => {
      const s = played();
      const next = matchReducer(s, {
        type: 'editRound',
        playerId: 'A',
        roundIndex: 0,
        input: { kind: 'normal', darts: parseThrow('S2, M, M'), field: 2 },
      });
      expect(next.error).toMatch(/runda 2/);
      expect(next.players).toBe(s.players);
    });

    it('avvisar olagligt val och rundor som inte finns', () => {
      const s = played();
      const edit = (roundIndex: number, field: Section) =>
        matchReducer(s, {
          type: 'editRound',
          playerId: 'A',
          roundIndex,
          input: { kind: 'normal', darts: parseThrow('S1, M, M'), field },
        }).error;
      expect(edit(0, 7)).toBeTruthy(); // 1 träffad och ledig: strykning ej tillåten
      expect(edit(5, 1)).toBeTruthy();
    });

    it('kan rätta en runda till en stege, och vinnaren räknas om', () => {
      let s = two();
      for (const n of SECTIONS) {
        s = shanghai(s, n);
        s = shanghai(s, n);
      }
      s = lastStege(lastStege(s));
      expect(s.winners).toEqual(['A', 'B']);
      s = run(s, {
        type: 'editRound',
        playerId: 'B',
        roundIndex: 20,
        input: { kind: 'stege', omgangar: [parseThrow('20, 1, 18'), parseThrow('4, 13, 6')] },
      });
      expect(s.players[1]!.total).toBe(2299 - 39 + 62);
      expect(s.winners).toEqual(['B']);
    });
  });

  it('tillståndet är JSON-serialiserbart och kan återskapas ur loggen', () => {
    let s = two();
    s = shanghai(s, 1);
    s = run(throwDarts(s, '20, 1, 18'), { type: 'chooseField', field: 'stege' }, { type: 'stegeContinue' });
    s = throwDarts(s, '4');
    const stored = JSON.parse(JSON.stringify({ setup: s.setup, events: s.events }));
    const restored = replay(stored.setup, stored.events);
    expect(restored).toEqual(s);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

// @vitest-environment node
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDbForTests, DB_NAME, DB_VERSION, getDb } from './db.ts';
import {
  DEFAULT_SETTINGS,
  clearAllData,
  deleteMatch,
  deletePlayer,
  discardActiveMatch,
  exportData,
  finishMatch,
  getActiveMatch,
  getHeadToHead,
  getLeaderboard,
  getPlayerStats,
  getProgress,
  getSettings,
  importData,
  listMatches,
  listPlayers,
  previewImport,
  requestPersistence,
  saveActiveMatch,
  saveSettings,
  savePlayer,
  type SavedMatch,
} from './index.ts';
import { buildActive, buildMatch, expectedTotal } from './testMatches.ts';

beforeEach(async () => {
  await closeDbForTests();
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const addPlayer = (name: string, extra: { createdAt?: number } = {}) => savePlayer({ name, color: '#c00', ...extra });

describe('schema', () => {
  it('skapar stores och index i version DB_VERSION', async () => {
    const db = await getDb();
    expect(db.version).toBe(DB_VERSION);
    expect([...db.objectStoreNames].sort()).toEqual(['kv', 'matches', 'players']);
    expect([...db.transaction('matches').store.indexNames]).toEqual(['byFinishedAt']);
  });

  it('öppnar en befintlig databas utan att röra data', async () => {
    await addPlayer('Anna');
    await closeDbForTests();
    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna']);
  });

  it('släpper anslutningen när en nyare version vill öppna', async () => {
    await getDb();
    const next = await openDB(DB_NAME, DB_VERSION + 1);
    expect(next.version).toBe(DB_VERSION + 1);
    next.close();
  });
});

describe('requestPersistence', () => {
  it('returnerar false utan navigator.storage', async () => {
    vi.stubGlobal('navigator', {});
    expect(await requestPersistence()).toBe(false);
  });

  it('anropar persist() och returnerar svaret', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', { storage: { persist, persisted: vi.fn().mockResolvedValue(false) } });
    expect(await requestPersistence()).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
  });

  it('returnerar false om persist() kastar', async () => {
    vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockRejectedValue(new Error('x')) } });
    expect(await requestPersistence()).toBe(false);
  });
});

describe('spelare', () => {
  it('skapar, listar i skapandeordning och uppdaterar', async () => {
    const b = await addPlayer('Bo', { createdAt: 2 });
    const a = await addPlayer(' Anna ', { createdAt: 1 });
    expect(a).toMatchObject({ name: 'Anna', archived: false, createdAt: 1 });
    expect(a.id).toBeTruthy();
    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna', 'Bo']);

    const upd = await savePlayer({ id: b.id, name: 'Bosse', color: '#00f' });
    expect(upd).toMatchObject({ id: b.id, name: 'Bosse', color: '#00f', createdAt: 2 });
    expect(await listPlayers()).toHaveLength(2);
  });

  it('avvisar tomt namn, för långt namn och dubblettnamn', async () => {
    await addPlayer('Anna');
    await expect(addPlayer('  ')).rejects.toThrow('Namnet får inte vara tomt.');
    await expect(addPlayer('A'.repeat(13))).rejects.toThrow('högst 12 tecken');
    await expect(addPlayer('anna')).rejects.toThrow('Det finns redan en spelare som heter anna.');
    expect(await listPlayers()).toHaveLength(1);
  });

  it('får byta namn på sig själv utan dubblettfel', async () => {
    const a = await addPlayer('Anna');
    await expect(savePlayer({ ...a, name: 'ANNA' })).resolves.toMatchObject({ name: 'ANNA' });
  });

  it('tillåter högst 8 aktiva spelare', async () => {
    for (let i = 1; i <= 8; i++) await addPlayer(`P${i}`, { createdAt: i });
    await expect(addPlayer('P9')).rejects.toThrow('högst 8 spelare');
    expect(await listPlayers()).toHaveLength(8);
    // Uppdatering av en befintlig spelare går fortfarande.
    const [first] = await listPlayers();
    await expect(savePlayer({ ...first!, name: 'Ny' })).resolves.toMatchObject({ name: 'Ny' });
  });

  it('raderar spelare utan historik och arkiverar spelare med historik', async () => {
    const a = await addPlayer('Anna');
    const b = await addPlayer('Bo');
    await finishMatch(buildMatch('m1', [{ id: a.id }], 100));

    expect(await deletePlayer(b.id)).toBe('deleted');
    expect(await deletePlayer(a.id)).toBe('archived');
    expect(await listPlayers()).toEqual([]);
    expect(await listPlayers(true)).toEqual([expect.objectContaining({ id: a.id, archived: true })]);
    // Statistiken finns kvar efter arkivering.
    expect((await getPlayerStats(a.id)).matches).toBe(1);
  });

  it('arkiverade spelare räknas inte mot gränsen och deras namn blir lediga', async () => {
    const ids: string[] = [];
    for (let i = 1; i <= 8; i++) ids.push((await addPlayer(`P${i}`, { createdAt: i })).id);
    await finishMatch(buildMatch('m1', [{ id: ids[0]! }], 100));
    expect(await deletePlayer(ids[0]!)).toBe('archived');
    await expect(addPlayer('P1')).resolves.toMatchObject({ name: 'P1' });
    // Återaktivering kräver en ledig plats.
    const archived = (await listPlayers(true)).find((p) => p.id === ids[0])!;
    await expect(savePlayer({ ...archived, name: 'Gamla P1', archived: false })).rejects.toThrow('högst 8 spelare');
  });

  it('kan inte ta bort en spelare i den pågående matchen', async () => {
    const a = await addPlayer('Anna');
    await saveActiveMatch(buildActive('x', [a.id]));
    await expect(deletePlayer(a.id)).rejects.toThrow('pågående matchen');
    expect(await listPlayers()).toHaveLength(1);
  });
});

describe('inställningar', () => {
  it('ger standardvärden och sparar ändringar', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    const s = { ...DEFAULT_SETTINGS, theme: 'ljust' as const, sound: false };
    await saveSettings(s);
    expect(await getSettings()).toEqual(s);
  });

  it('fyller i nya inställningar med standardvärden', async () => {
    await (await getDb()).put('kv', { theme: 'ljust' }, 'settings');
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: 'ljust' });
  });
});

describe('matcher', () => {
  it('sparar, läser och kastar pågående match', async () => {
    expect(await getActiveMatch()).toBeNull();
    const m = buildActive('x', ['A', 'B']);
    await saveActiveMatch(m);
    expect(await getActiveMatch()).toEqual(m);
    const more = { ...m, events: [...m.events, { type: 'addDart' as const, dart: { section: 'miss' as const } }], updatedAt: 3 };
    await saveActiveMatch(more);
    expect((await getActiveMatch())!.events).toHaveLength(3);
    await discardActiveMatch();
    expect(await getActiveMatch()).toBeNull();
  });

  it('finishMatch flyttar matchen till historiken, nyast först', async () => {
    const m1 = buildMatch('m1', [{ id: 'A' }], 100);
    const m2 = buildMatch('m2', [{ id: 'A' }], 200);
    await saveActiveMatch({ ...m2, finishedAt: null });
    await finishMatch(m1);
    // m1 var inte den aktiva matchen, så den aktiva ligger kvar.
    expect(await getActiveMatch()).not.toBeNull();
    await finishMatch({ ...m2, finishedAt: null });
    expect(await getActiveMatch()).toBeNull();
    const list = await listMatches();
    expect(list.map((m) => m.id)).toEqual(['m2', 'm1']);
    expect(list[0]!.finishedAt).toEqual(expect.any(Number));
    expect(list[1]!.finishedAt).toBe(100);
  });

  it('finishMatch validerar med spellogiken', async () => {
    await expect(finishMatch(buildActive('x', ['A']))).rejects.toThrow('inte färdigspelad');
    const m = buildMatch('m1', [{ id: 'A' }], 100);
    const broken: SavedMatch = { ...m, events: [...m.events, { type: 'stegeStop' }] };
    await expect(finishMatch(broken)).rejects.toThrow('Matchen är ogiltig');
    expect(await listMatches()).toEqual([]);
  });

  it('deleteMatch tar bort ur historiken', async () => {
    await finishMatch(buildMatch('m1', [{ id: 'A' }], 100));
    await finishMatch(buildMatch('m2', [{ id: 'A' }], 200));
    await deleteMatch('m1');
    expect((await listMatches()).map((m) => m.id)).toEqual(['m2']);
  });

  it('clearAllData raderar allt', async () => {
    await addPlayer('Anna');
    await saveSettings({ ...DEFAULT_SETTINGS, sound: false });
    await saveActiveMatch(buildActive('x', ['A']));
    await finishMatch(buildMatch('m1', [{ id: 'A' }], 100));
    await clearAllData();
    expect(await listPlayers(true)).toEqual([]);
    expect(await listMatches()).toEqual([]);
    expect(await getActiveMatch()).toBeNull();
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});

describe('statistik', () => {
  // A: singlar (240). B: dubblar (450). C: singlar med Shanghai på 20 och misslyckad stege.
  const planA = {};
  const planB = { mult: 'D' as const };
  const planC = { shanghaiOn: [20], stege: '20,1,18 | 5,12,3', stegeFails: true };

  async function seed() {
    const a = await addPlayer('Anna', { createdAt: 1 });
    const b = await addPlayer('Bo', { createdAt: 2 });
    const c = await addPlayer('Cissi', { createdAt: 3 });
    // m1: A mot B, B vinner. m2: A mot B lika (delad vinst). m3: A solo. m4: A, B, C (B vinner).
    await finishMatch(buildMatch('m1', [{ id: a.id, plan: planA }, { id: b.id, plan: planB }], 100));
    await finishMatch(buildMatch('m2', [{ id: a.id, plan: planA }, { id: b.id, plan: planA }], 200));
    await finishMatch(buildMatch('m3', [{ id: a.id, plan: { stege: '20,1,18 | 4,13,6' } }], 300));
    await finishMatch(
      buildMatch('m4', [{ id: c.id, plan: planC }, { id: a.id, plan: planA }, { id: b.id, plan: planB }], 400),
    );
    return { a: a.id, b: b.id, c: c.id };
  }

  it('förväntade totalpoäng stämmer med reducern', () => {
    expect(expectedTotal(planA)).toBe(240);
    expect(expectedTotal(planB)).toBe(450);
    expect(expectedTotal(planC)).toBe(210 - 20 + 170);
  });

  it('getPlayerStats räknar om allt ur historiken', async () => {
    const { a } = await seed();
    const s = await getPlayerStats(a);
    // Profilnamnet gäller, inte namnet som sparades i matchen.
    expect(s).toMatchObject({
      playerId: a,
      name: 'Anna',
      matches: 4,
      versusMatches: 3, // m3 är solo
      wins: 1, // delad vinst i m2; solovinsten i m3 räknas inte
      shanghais: 0,
      bestStege: 66,
      longestStege: 6,
    });
    expect(s.winRate).toBeCloseTo(100 / 3);
    // Totalpoäng 240, 240, 276 (210 + 66), 240.
    expect(s.avgScore).toBeCloseTo((240 * 3 + 276) / 4);
    expect(s.bestScore).toBe(276);
    expect(s.avgPerRound).toBeCloseTo((240 * 3 + 276) / 84);
    // Sifferrundor: 1 markering och 1 träff per 3 pilar. Stegar: 3 + 3 + 6 + 3 träffar, alla singlar.
    const marks = 80 + 15;
    const darts = 80 * 3 + 15;
    expect(s.mpr).toBeCloseTo((marks * 3) / darts);
    expect(s.hitPercent).toBeCloseTo((marks / darts) * 100);
    expect(s.perNumber[7]).toEqual({ hitPercent: expect.closeTo(100 / 3), mpr: 1, avgScore: 7 });
    expect(Object.keys(s.perNumber)).toHaveLength(20);
    expect(s.stege).toEqual({ attempts: 4, avgScore: (30 * 3 + 66) / 4, hitPercent: 100, mpr: 3, successRate: 100 });
  });

  it('räknar Shanghai, misslyckad stege och strykning', async () => {
    const { c } = await seed();
    const s = await getPlayerStats(c);
    expect(s).toMatchObject({ matches: 1, versusMatches: 1, wins: 0, shanghais: 1, bestStege: 0, longestStege: null });
    expect(s.perNumber[20]).toEqual({ hitPercent: 100, mpr: 6, avgScore: 170 });
    // Misslyckad stege: 6 pilar, 3 träffar (från omgång 1), 0 poäng.
    expect(s.stege).toEqual({ attempts: 1, avgScore: 0, hitPercent: 50, mpr: 1.5, successRate: 0 });

    // Struken stege räknas inte som försök.
    await finishMatch(buildMatch('m5', [{ id: c, plan: { stege: null } }], 500));
    const s2 = await getPlayerStats(c);
    expect(s2.stege.attempts).toBe(1);
    expect(s2.matches).toBe(2);
  });

  it('ger tomma värden för spelare utan matcher', async () => {
    const d = await addPlayer('David');
    const s = await getPlayerStats(d.id);
    expect(s).toMatchObject({
      name: 'David', matches: 0, wins: 0, winRate: null, avgScore: null, bestScore: null,
      avgPerRound: null, mpr: null, hitPercent: null, bestStege: null,
      stege: { attempts: 0, avgScore: null, hitPercent: null, mpr: null, successRate: null },
    });
    expect(s.perNumber[1]).toEqual({ hitPercent: null, mpr: null, avgScore: null });
  });

  it('hoppar över trasiga matcher i historiken', async () => {
    const { a } = await seed();
    const bad = buildMatch('bad', [{ id: a }], 50);
    await (await getDb()).put('matches', { ...bad, events: bad.events.slice(0, 10) });
    expect((await getPlayerStats(a)).matches).toBe(4);
  });

  it('getLeaderboard sorterar på vinster och sedan snittpoäng', async () => {
    const { a, b, c } = await seed();
    const d = await addPlayer('David');
    const board = await getLeaderboard();
    // B: 3 vinster (m1, m2 delad, m4). A: 1 vinst. C och D: 0, C har snitt, D saknar.
    expect(board.map((s) => s.playerId)).toEqual([b, a, c, d.id]);
    expect(board[0]).toMatchObject({ wins: 3, versusMatches: 3, winRate: 100 });
  });

  it('getLeaderboard visar arkiverade spelare som har matcher', async () => {
    const { c } = await seed();
    const e = await addPlayer('Erik');
    expect(await deletePlayer(c)).toBe('archived');
    expect(await deletePlayer(e.id)).toBe('deleted');
    const ids = (await getLeaderboard()).map((s) => s.playerId);
    expect(ids).toContain(c);
    expect(ids).toHaveLength(3);
  });

  it('getHeadToHead jämför de två spelarnas poäng i gemensamma matcher', async () => {
    const { a, b, c } = await seed();
    expect(await getHeadToHead(a, b)).toEqual({
      a, b, matches: 3, winsA: 0, winsB: 2, draws: 1,
      avgScoreA: 240, avgScoreB: (450 + 240 + 450) / 3, recent: ['B', 'draw', 'B'],
    });
    // I m4 vann B matchen, men C (360) slog A (240) i mötet dem emellan.
    expect(await getHeadToHead(c, a)).toMatchObject({ matches: 1, winsA: 1, winsB: 0, draws: 0 });
    expect(await getHeadToHead(a, a)).toMatchObject({ matches: 0, avgScoreA: null, recent: [] });
  });

  it('getProgress ger en punkt per match, äldst först', async () => {
    const { a } = await seed();
    const p = await getProgress(a);
    expect(p.map((x) => [x.matchId, x.date, x.score])).toEqual([
      ['m1', 100, 240], ['m2', 200, 240], ['m3', 300, 276], ['m4', 400, 240],
    ]);
    expect(p[0]!.mpr).toBeCloseTo((23 * 3) / 63);
    expect(p[0]!.hitPercent).toBeCloseTo((23 / 63) * 100);
  });
});

describe('backup', () => {
  it('export och import tur och retur', async () => {
    const { a } = await (async () => {
      const a = await addPlayer('Anna', { createdAt: 1 });
      await addPlayer('Bo', { createdAt: 2 });
      return { a };
    })();
    await saveSettings({ ...DEFAULT_SETTINGS, theme: 'ljust', undoLeft: true });
    await finishMatch(buildMatch('m1', [{ id: a.id }], 100));
    await finishMatch(buildMatch('m2', [{ id: a.id, plan: { mult: 'T' } }], 200));
    await saveActiveMatch(buildActive('x', [a.id]));
    await deletePlayer(a.id).catch(() => undefined); // i pågående match: inget händer

    const json = await exportData();
    const parsed = JSON.parse(json);
    expect(parsed).toMatchObject({ app: 'shanghai21', formatVersion: 1 });
    const before = {
      players: await listPlayers(true), matches: await listMatches(),
      settings: await getSettings(), active: await getActiveMatch(), stats: await getPlayerStats(a.id),
    };

    await clearAllData();
    await addPlayer('Skräp');
    expect(previewImport(json)).toEqual({ players: 2, matches: 2, latestFinishedAt: 200, hasActiveMatch: true });
    expect(await importData(json)).toEqual({ players: 2, matches: 2 });

    expect(await listPlayers(true)).toEqual(before.players);
    expect(await listMatches()).toEqual(before.matches);
    expect(await getSettings()).toEqual(before.settings);
    expect(await getActiveMatch()).toEqual(before.active);
    expect(await getPlayerStats(a.id)).toEqual(before.stats);
    expect(await exportData()).toEqual(expect.stringContaining('"formatVersion": 1'));
  });

  it('avvisar ogiltiga filer med svensk text och rör inte befintlig data', async () => {
    await addPlayer('Anna');
    const good = JSON.parse(await exportData());
    const match = buildMatch('m1', [{ id: 'A' }], 100);
    const cases: [unknown, string][] = [
      ['inte json', 'inte JSON'],
      [[], 'saknar innehåll'],
      [{ ...good, app: 'annan' }, 'annan app'],
      [{ ...good, formatVersion: undefined }, 'formatversion saknas'],
      [{ ...good, formatVersion: 99 }, 'nyare version'],
      [{ ...good, players: 'x' }, 'spelarlistan saknas'],
      [{ ...good, matches: undefined }, 'matchlistan saknas'],
      [{ ...good, players: [{ id: 'p', name: 'X' }] }, 'spelare 1 har fel format'],
      [{ ...good, players: [good.players[0], good.players[0]] }, 'dubbla id'],
      [{ ...good, players: Array.from({ length: 9 }, (_, i) => ({ ...good.players[0], id: `p${i}`, name: `P${i}` })) }, 'högst 8'],
      [{ ...good, matches: [{ ...match, finishedAt: null }] }, 'saknar sluttid'],
      [{ ...good, matches: [{ ...match, events: match.events.slice(0, 5) }] }, 'inte färdigspelad'],
      [{ ...good, matches: [match, match] }, 'dubbla id'],
      [{ ...good, activeMatch: { ...match, events: [{ type: 'stegeStop' }] } }, 'pågående matchen'],
    ];
    for (const [data, msg] of cases) {
      const json = typeof data === 'string' ? data : JSON.stringify(data);
      await expect(importData(json), msg).rejects.toThrow(msg);
    }
    await expect(importData('{}')).rejects.toThrow('Filen är ingen giltig backup från Shanghai 21');
    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna']);
  });

  it('tål saknade och okända inställningar vid import', async () => {
    const json = JSON.stringify({ formatVersion: 1, players: [], matches: [], settings: { theme: 'neon', sound: false } });
    expect(await importData(json)).toEqual({ players: 0, matches: 0 });
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, sound: false });
    expect(await getActiveMatch()).toBeNull();
  });
});

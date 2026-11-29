/// <reference lib="dom" />
// QA-tester (oberoende granskning). Körs med `npm run test:e2e`.
// Skärmdumpsflödet körs bara med QA_SCREENS=1 och skriver till qa/screenshots/ (gitignorerad lokalt).
import { expect, test, type Page } from '@playwright/test';
import {
  SECTIONS,
  currentFreeFields,
  createMatch,
  matchReducer,
  parseDart,
  type Dart,
  type MatchEvent,
  type MatchState,
  type PlayerRef,
} from '../src/game/index.ts';
import { addPlayers, dart, expectActive, freshStart, ladderDart, round, startMatch } from './helpers.ts';

test.use({ reducedMotion: 'reduce' });

// ---------------------------------------------------------------------------
// Hjälpfunktioner
// ---------------------------------------------------------------------------

interface Profile {
  id: string;
  name: string;
  color: string;
  createdAt: number;
  archived: boolean;
}
interface Saved {
  id: string;
  setup: { players: PlayerRef[] };
  events: MatchEvent[];
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
}

const COLORS = ['#E0383E', '#2E9E4F', '#3A7BD5', '#D9711A', '#9B59D0', '#1A9A9A', '#D9488F', '#A8841A'];
export const NAMES8 = ['Anna', 'Wwwwwwwwwwww', 'Åsa-Märta', 'David', 'Eva', 'Fredrik', 'Gunilla', 'Hampus'];

function profiles(names: readonly string[]): Profile[] {
  return names.map((name, i) => ({ id: `p${i + 1}`, name, color: COLORS[i]!, createdAt: 1_700_000_000_000 + i, archived: false }));
}

/** Liten deterministisk slumpgenerator. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function apply(state: MatchState, e: MatchEvent): MatchState {
  const next = matchReducer(state, e);
  if (next.error) throw new Error(`${next.error} (${JSON.stringify(e)})`);
  return next;
}

/**
 * Spelar en match med spellogiken: varje spelare siktar på lägsta lediga fält.
 * `stopAfter` = antal rundor per spelare innan generatorn stannar (pågående match).
 */
function generate(players: PlayerRef[], seed: number, stopAfter = 21): MatchState {
  const r = rng(seed);
  let s = createMatch({ players });
  const add = (d: Dart) => (s = apply(s, { type: 'addDart', dart: d }));
  while (!s.finished) {
    const pi = s.currentPlayerIndex!;
    if (s.players[pi]!.rounds.length >= stopAfter && s.players.every((p) => p.rounds.length >= stopAfter)) break;
    const free = currentFreeFields(s);
    const target = free[0]!;
    if (target === 'stege') {
      for (const d of ['S20', 'D1', 'T18']) add(parseDart(d));
      let k = 1;
      const ext = [['4', '13', '6'], ['10', '15', '2'], ['17', '3', '19']];
      while (s.turn?.phase === 'stege' && s.turn.awaitingDecision && k < 4 && r() < 0.5) {
        s = apply(s, { type: 'stegeContinue' });
        for (const d of ext[k - 1]!) add(parseDart(r() < 0.85 ? d : 'M'));
        k++;
      }
      if (s.turn?.phase === 'stege' && s.turn.awaitingDecision) s = apply(s, { type: 'stegeStop' });
      continue;
    }
    const n = target;
    const x = r();
    const darts: string[] =
      x < 0.04 ? [`S${n}`, `D${n}`, `T${n}`] : [r() < 0.6 ? `S${n}` : r() < 0.5 ? `D${n}` : 'M', r() < 0.4 ? `T${n}` : 'M', 'M'];
    for (const d of darts) add(parseDart(d));
    if (s.turn?.phase === 'choosing') {
      s = s.turn.mustStrike ? apply(s, { type: 'strike', field: n }) : apply(s, { type: 'chooseField', field: s.turn.legal[0]! });
    }
  }
  return s;
}

function saved(id: string, s: MatchState, t: number, finished: boolean): Saved {
  return {
    id,
    setup: { players: [...s.setup.players] },
    events: [...s.events],
    startedAt: t,
    updatedAt: t + 1000,
    finishedAt: finished ? t + 1000 : null,
  };
}

function backup(opts: { players: Profile[]; matches?: Saved[]; active?: Saved | null; theme?: 'pub' | 'ljust' }): string {
  return JSON.stringify({
    app: 'shanghai21',
    formatVersion: 1,
    exportedAt: Date.now(),
    players: opts.players,
    settings: { theme: opts.theme ?? 'pub', sound: false, effects: true, vibration: false, undoLeft: false, keepAwake: false },
    matches: opts.matches ?? [],
    activeMatch: opts.active ?? null,
  });
}

/** Historik med flera matcher mellan spelarna (för statistik). */
function history(ps: Profile[], count: number): Saved[] {
  const out: Saved[] = [];
  for (let i = 0; i < count; i++) {
    const n = 2 + (i % Math.min(3, ps.length - 1));
    const who = ps.slice(i % 2, (i % 2) + n).map((p) => ({ id: p.id, name: p.name }));
    out.push(saved(`m${i + 1}`, generate(who, 100 + i), 1_730_000_000_000 + i * 86_400_000, true));
  }
  return out;
}

async function gotoStart(page: Page) {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
}

async function importBackup(page: Page, json: string) {
  await gotoStart(page);
  await page.getByRole('button', { name: 'Inställningar' }).click();
  await page.getByTestId('import-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await page.getByRole('button', { name: 'Ersätt data' }).click();
  await expect(page.getByText(/^Importerade/)).toBeVisible();
  await page.getByRole('button', { name: '‹ Tillbaka' }).click();
  await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
}

async function continueMatch(page: Page) {
  await page.getByRole('button', { name: /Fortsätt match/ }).click();
  await expect(page.getByTestId('game')).toBeVisible();
}

/** Läser resultattavlans rad: [poäng, snitt, mpr, träff%]. */
async function sbRow(page: Page, name: string): Promise<string[]> {
  const cells = page.getByTestId(`sb-${name}`).locator('td.c-num');
  const all = await cells.allInnerTexts();
  return [all[0]!.split(/\s/)[0]!, ...all.slice(1)].map((t) => t.replace(/ /g, ' ').trim());
}

async function soloMatch(page: Page, name = 'Solo') {
  await freshStart(page);
  await addPlayers(page, [name]);
  await startMatch(page, [name]);
}

/** Fyller fält genom rundor "S{n}, M, M" (automatiskt val). */
async function takeFields(page: Page, fields: number[]) {
  for (const n of fields) await round(page, [`S${n}`, 'M', 'M']);
}

/** Sant om skärmdumpar ska tas (QA_SCREENS=1). */
const SHOTS = !!process.env.QA_SCREENS;
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.waitForTimeout(150);
  await page.screenshot({ path: `qa/screenshots/${name}.png` });
}

// ---------------------------------------------------------------------------
// 2. Regelkontroll genom UI:t (facit: docs/regler.md)
// ---------------------------------------------------------------------------

test.describe('regler genom UI', () => {
  test('T01/T59: S20 T20 S5 valt på 20 ger 80, MPR 4,00, träff 67 %', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S20', 'T20', 'S5']);
    await expect(page.getByTestId('choose-20')).toContainText('80 p');
    await expect(page.getByTestId('choose-5')).toContainText('5 p');
    await page.getByTestId('choose-20').click();
    expect(await sbRow(page, 'Solo')).toEqual(['80', '80,0', '4,00', '67 %']);
  });

  test('T08/T61: Shanghai på 20 ger 170 och guldbricka', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S20', 'D20', 'T20']);
    // Bara 20 är lagligt: automatiskt val.
    await expect(page.getByTestId('score-Solo')).toHaveText('170');
    await expect(page.getByRole('status').filter({ hasText: 'Shanghai' })).toBeVisible();
    expect(await sbRow(page, 'Solo')).toEqual(['170', '170,0', '6,00', '100 %']);
  });

  test('T09: Shanghai i annan ordning (T1 S1 D1) ger 56', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['T1', 'S1', 'D1']);
    await expect(page.getByTestId('score-Solo')).toHaveText('56');
  });

  test('T04/T06: tre dubblar och S5 D5 D5 ger ingen Shanghai', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['D7', 'D7', 'D7']);
    await expect(page.getByTestId('score-Solo')).toHaveText('42');
    await round(page, ['S5', 'D5', 'D5']);
    await expect(page.getByTestId('score-Solo')).toHaveText('67');
  });

  test('T11: Shanghai på upptagen 20 tvingar strykning utan bonus', async ({ page }) => {
    await soloMatch(page);
    await takeFields(page, [20]);
    await round(page, ['S20', 'D20', 'T20']);
    await expect(page.getByText('✗ Inget ledigt fält träffat')).toBeVisible();
    await expect(page.getByTestId('strike-20')).toHaveCount(0);
    await expect(page.getByTestId('strike-stege')).toBeVisible();
    await page.getByTestId('strike-7').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('20');
    expect(await sbRow(page, 'Solo')).toEqual(['20', '10,0', '0,50', '17 %']);
  });

  test('T12/T14: tvingat fältval när bara en ledig siffra träffas', async ({ page }) => {
    await soloMatch(page);
    await takeFields(page, [20]);
    await round(page, ['S20', 'D20', 'S5']);
    // Lagliga = {5}: automatiskt, inget ark.
    await expect(page.getByText('Välj fält för rundan')).toHaveCount(0);
    await expect(page.getByTestId('score-Solo')).toHaveText('25');
  });

  test('T17: tre missar, stryk Stege', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['M', 'M', 'M']);
    await expect(page.getByTestId('strike-1')).toContainText('Förslag');
    await page.getByTestId('strike-stege').click();
    await expect(page.getByRole('button', { name: 'Stege ✗' })).toBeDisabled();
    expect(await sbRow(page, 'Solo')).toEqual(['0', '0,0', '0,00', '0 %']);
  });

  test('T18/T19: stege blockerar strykning och väljs automatiskt', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S20', 'S1', 'S18']);
    for (const f of ['20', '1', '18', 'stege']) await expect(page.getByTestId(`choose-${f}`)).toBeVisible();
    await page.getByTestId('choose-20').click();
    await takeFields(page, [1, 18]);
    await round(page, ['S20', 'S1', 'S18']);
    await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (39 p)');
    await page.getByTestId('stege-stanna').click();
    await expect(page.getByTestId('score-Solo')).toHaveText(String(20 + 1 + 18 + 39));
  });

  test('T28 + K6: stege över wrap 5-20-1, sedan 12-5-20 med upptagen Stege', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    await ladderDart(page, 5);
    await ladderDart(page, 20);
    await ladderDart(page, 1);
    await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (26 p)');
    await page.getByTestId('stege-stanna').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('26');
    // T29 i rundan efter (vanlig inmatning): 12, 5, 20 är en startstege men Stege är upptagen.
    await round(page, ['S12', 'S5', 'S20']);
    for (const f of ['12', '5', '20']) await expect(page.getByTestId(`choose-${f}`)).toBeVisible();
    await expect(page.getByTestId('choose-stege')).toHaveCount(0);
  });

  test('T29: stege 12-5-20 via vanlig inmatning ger Stege som val och 59 p (D12+T5+S20)', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['D12', 'T5', 'S20']);
    await expect(page.getByTestId('choose-stege')).toContainText('59 p');
    await page.getByTestId('choose-stege').click();
    await page.getByTestId('stege-stanna').click();
    expect(await sbRow(page, 'Solo')).toEqual(['59', '59,0', '6,00', '100 %']);
  });

  test('T38: förlängning åt båda hållen i valfri ordning (13, 5, 4) ger 61', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    await ladderDart(page, 1);
    await ladderDart(page, 18);
    await ladderDart(page, 20);
    await page.getByTestId('stege-fortsatt').click();
    await ladderDart(page, 13);
    await ladderDart(page, 5);
    await ladderDart(page, 4);
    await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (61 p)');
    await page.getByTestId('stege-stanna').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('61');
  });

  test('T39: förlängning över wrap (9,12,5 | 1,20,18) ger 65', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [9, 12, 5]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    for (const s of [1, 20, 18]) await ladderDart(page, s);
    await page.getByTestId('stege-stanna').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('65');
  });

  test('T45: förlängning med lucka ger 0 och förbrukar stegen', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [20, 1, 18]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    for (const s of [13, 6, 10]) await ladderDart(page, s);
    await expect(page.getByRole('status').filter({ hasText: 'Stegen bröts – 0 p' })).toBeVisible();
    await expect(page.getByTestId('score-Solo')).toHaveText('0');
    await expect(page.getByRole('button', { name: 'Stege ✗' })).toBeDisabled();
    // T67-liknande: 3 träffar av 6 pilar, MPR 1,50.
    expect(await sbRow(page, 'Solo')).toEqual(['0', '0,0', '1,50', '50 %']);
  });

  test('T48/T66: fel i omgång 3 ger 0, MPR 2,00 och 67 %', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [20, 1, 18]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    for (const s of [4, 13, 6]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    await ladderDart(page, 10);
    await ladderDart(page, 15);
    await page.getByTestId('miss').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('0');
    expect(await sbRow(page, 'Solo')).toEqual(['0', '0,0', '2,00', '67 %']);
  });

  test('T65b: stege med D/T ger 80 p och MPR 6,00', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    await ladderDart(page, 20, 'T');
    await ladderDart(page, 1, 'D');
    await ladderDart(page, 18, 'S');
    await page.getByTestId('stege-stanna').click();
    expect(await sbRow(page, 'Solo')).toEqual(['80', '80,0', '6,00', '100 %']);
  });

  test('T51/T53: full stege med bull i omgång 7 ger 235', async ({ page }) => {
    test.setTimeout(90_000);
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    const omg = [[20, 1, 18], [4, 13, 6], [10, 15, 2], [17, 3, 19], [7, 16, 8], [11, 14, 5]];
    const values = [39, 62, 89, 128, 159, 189];
    for (let i = 0; i < omg.length; i++) {
      for (const s of omg[i]!) await ladderDart(page, s);
      await expect(page.getByTestId('stege-stanna')).toHaveText(`STANNA (${values[i]} p)`);
      await page.getByTestId('stege-fortsatt').click();
    }
    await ladderDart(page, 12);
    await page.getByTestId('ladder-bull').click();
    await page.getByTestId('bull-bull').click();
    await ladderDart(page, 9);
    await expect(page.getByTestId('score-Solo')).toHaveText('235') // 1+…+20 + bull 25;
    // T68: 21 markeringar på 21 pilar.
    expect(await sbRow(page, 'Solo')).toEqual(['235', '235,0', '3,00', '100 %']);
  });

  test('T69: MPR räknas per 3 pilar över rundor (3,25 / 92 % / 83,0)', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S20', 'T20', 'S5']);
    await page.getByTestId('choose-20').click();
    await page.getByRole('button', { name: 'STEGE' }).click();
    // 20 är upptagen men stegen ignorerar det.
    for (const s of [1, 18, 4]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    for (const s of [13, 6, 10]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    for (const s of [15, 2, 17]) await ladderDart(page, s);
    await page.getByTestId('stege-stanna').click();
    expect(await sbRow(page, 'Solo')).toEqual(['166', '83,0', '3,25', '92 %']); // 80 + (23 + 29 + 34)
  });

  test('T24/K8: sista fältet Stege utan startstege stryks automatiskt', async ({ page }) => {
    test.setTimeout(90_000);
    await soloMatch(page);
    await takeFields(page, SECTIONS.map(Number));
    await expect(page.getByTestId('target')).toHaveText('Mål: Stege');
    await round(page, ['S20', 'S1', 'S4']);
    await expect(page.getByRole('heading', { name: 'Matchen är slut' })).toBeVisible();
    await expect(page.getByTestId('winner')).toContainText('210 p');
  });
});

/** Stege låst, omgång 1–6 enligt T51 och "fortsätt" till omgång 7. */
async function ladderToRound7(page: Page) {
  await page.getByRole('button', { name: 'STEGE' }).click();
  for (const o of [[20, 1, 18], [4, 13, 6], [10, 15, 2], [17, 3, 19], [7, 16, 8], [11, 14, 5]]) {
    for (const s of o) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
  }
  await expect(page.getByText(/STEGE · omgång 7/)).toBeVisible();
}

test.describe('regler genom UI, stege omgång 7 och kantfall', () => {
  for (const [id, darts] of [
    ['T55', ['9', '12', 'M']],
    ['T57', ['9', 'B', '14']],
    ['T58', ['9', 'B', 'B']],
  ] as const) {
    test(`${id}: omgång 7 ${darts.join(', ')} ger 0`, async ({ page }) => {
      test.setTimeout(90_000);
      await soloMatch(page);
      await ladderToRound7(page);
      for (const d of darts) {
        if (d === 'M') await page.getByTestId('miss').click();
        else if (d === 'B') {
          await page.getByTestId('ladder-bull').click();
          await page.getByTestId('bull-bullseye').click();
        } else await ladderDart(page, Number(d));
      }
      await expect(page.getByTestId('score-Solo')).toHaveText('0');
      await expect(page.getByRole('button', { name: 'Stege ✗' })).toBeDisabled();
    });
  }

  test('T33/K9: bull i omgång 1 registreras inte och visar hjälptext', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    await ladderDart(page, 20);
    await page.getByTestId('ladder-bull').click();
    await expect(page.getByTestId('ladder-status')).toContainText('Bull räknas bara i 7:e omgången');
    await expect(page.getByTestId('slot-2')).toHaveAccessibleName('Stegpil 2: tom');
  });

  test('T30: låst stege med 20, 1, 4 ger vanligt fältval', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [20, 1, 4]) await ladderDart(page, s);
    for (const f of ['20', '1', '4']) await expect(page.getByTestId(`choose-${f}`)).toBeVisible();
    await expect(page.getByTestId('choose-stege')).toHaveCount(0);
  });

  test('stege upptäckt i efterhand: välj Stege i fältvalet och förläng', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['T20', 'S1', 'D18']);
    await expect(page.getByTestId('choose-20')).toContainText('60 p');
    await page.getByTestId('choose-stege').click();
    await page.getByTestId('stege-fortsatt').click();
    for (const s of [5, 12, 9]) await ladderDart(page, s);
    await page.getByTestId('stege-stanna').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('123');
    // T40/T65b-liknande: 3+2+... markeringar: T20 D1 S18 = 6, sedan 3 singlar = 3 → 9 × 3 / 6 = 4,50.
    expect(await sbRow(page, 'Solo')).toEqual(['123', '123,0', '4,50', '100 %']); // 60+1+36 + 5+12+9
  });

  // BUGG: replaceDart spelar inte om chooseField('stege'). Rättar man en pil på Stanna/Fortsätt-
  // arket efter att Stege valts i fältvalet hamnar man i fältvalet igen i stället för på arket.
  test('rätta pil på Stanna/Fortsätt efter att Stege valts i fältvalet', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['T20', 'S1', 'D18']);
    await page.getByTestId('choose-stege').click();
    await expect(page.getByTestId('stege-stanna')).toBeVisible();
    await page.getByTestId('slot-1').click();
    await page.getByTestId('ladder-board').getByRole('button', { name: /^20(,|$)/ }).click();
    await page.getByTestId('sdt-S').click();
    await shot(page, 'bug-stege-ratta-pil');
    await expect(page.getByTestId('stege-stanna')).toBeVisible();
  });

  test('Avbryt mellan omgångar går tillbaka till Stanna/Fortsätt', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [20, 1, 18]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    await page.getByTestId('stege-avbryt').click();
    await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (39 p)');
  });

  test('K16: rätta en pil mitt i en förlängning via pilplatsen', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [20, 1, 18]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    await ladderDart(page, 10); // fel, ska vara 4
    await expect(page.getByTestId('ladder-status')).toContainText('stegen bryts');
    await page.getByTestId('slot-1').click();
    await ladderDart(page, 4);
    await expect(page.getByTestId('ladder-status')).toContainText('Möjlig: ja');
    await ladderDart(page, 13);
    await ladderDart(page, 6);
    await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (62 p)');
  });
});

// ---------------------------------------------------------------------------
// 3. Robusthet
// ---------------------------------------------------------------------------

test.describe('robusthet', () => {
  test('omladdning mitt i en stegeomgång återställer exakt samma pil', async ({ page }) => {
    await soloMatch(page);
    await page.getByRole('button', { name: 'STEGE' }).click();
    for (const s of [20, 1, 18]) await ladderDart(page, s);
    await page.getByTestId('stege-fortsatt').click();
    await ladderDart(page, 4, 'T');
    await page.reload();
    await continueIfStart(page);
    await expect(page.getByText(/STEGE · omgång 2/)).toBeVisible();
    await expect(page.getByTestId('slot-1')).toContainText('St T4');
    await ladderDart(page, 13);
    await ladderDart(page, 6);
    await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (70 p)');
  });

  test('ångra över flera turbyten med 3 spelare', async ({ page }) => {
    await freshStart(page);
    await addPlayers(page, ['Anna', 'Bert', 'Cia']);
    await startMatch(page, ['Anna', 'Bert', 'Cia']);
    await round(page, ['S1', 'M', 'M']); // Anna 1 (auto)
    await round(page, ['S2', 'S3', 'M']); // Bert väljer
    await page.getByTestId('choose-3').click();
    await round(page, ['M', 'M', 'M']); // Cia stryker
    await page.getByTestId('strike-5').click();
    await expectActive(page, 'Anna');
    await expect(page.getByTestId('undo')).toHaveAccessibleName('Ångra Cias strykning');
    await page.getByTestId('undo').click();
    await expectActive(page, 'Cia');
    await expect(page.getByTestId('undo')).toHaveAccessibleName('Ångra Miss');
    for (let i = 0; i < 3; i++) await page.getByTestId('undo').click();
    await expect(page.getByTestId('undo')).toHaveAccessibleName('Ångra Berts val');
    await page.getByTestId('undo').click();
    await expect(page.getByTestId('choose-3')).toBeVisible();
    await expect(page.getByTestId('score-Bert')).toHaveText('0');
    for (let i = 0; i < 3; i++) await page.getByTestId('undo').click();
    // Annas auto-val ångras genom att hennes tredje pil tas bort (B13: etiketten säger vems runda).
    await expect(page.getByTestId('undo')).toHaveAccessibleName('Ångra Annas val (Miss)');
    await page.getByTestId('undo').click();
    await expectActive(page, 'Anna');
    await expect(page.getByTestId('score-Anna')).toHaveText('0');
    await expect(page.getByTestId('slot-2')).toContainText('Miss');
  });

  test('snabbinmatning: förvald siffra, Nästa ger missar och Ångra tar bort Nästa i ett steg', async ({ page }) => {
    await soloMatch(page);
    // Ett tryck per pil på samma siffra.
    await page.getByTestId('num-20').click();
    await page.getByTestId('sdt-S').click();
    await page.getByTestId('sdt-D').click();
    await expect(page.getByTestId('slot-2')).toContainText('D20');
    // Nästa efter 2 pilar: 1 miss, 20 väljs automatiskt (60 p).
    await page.getByTestId('next').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('60');
    expect(await sbRow(page, 'Solo')).toEqual(['60', '60,0', '3,00', '67 %']);
    // Ny runda: ingen siffra förvald.
    await expect(page.getByTestId('sdt-S')).toBeDisabled();
    await page.getByTestId('undo').click();
    await expect(page.getByTestId('score-Solo')).toHaveText('0');
    await expect(page.getByTestId('slot-3')).toContainText('·');
    // Omladdning efter Nästa: rundan finns kvar.
    await page.getByTestId('next').click();
    await page.reload();
    await continueIfStart(page);
    await expect(page.getByTestId('score-Solo')).toHaveText('60');
    // Nästa utan pilar: tre missar, strykning.
    await page.getByTestId('next').click();
    await expect(page.getByText('✗ Inget ledigt fält träffat')).toBeVisible();
    await expect(page.getByTestId('next')).toBeDisabled();
  });

  test('rätta en tidigare runda räknar om totalen', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S20', 'M', 'M']);
    await round(page, ['S5', 'M', 'M']);
    await expect(page.getByTestId('score-Solo')).toHaveText('25');
    await page.getByRole('button', { name: 'Protokoll' }).click();
    await page.getByRole('button', { name: /Solo, 20: 20\. Rätta\./ }).click();
    await page.locator('.edit-darts select').nth(1).selectOption('T20');
    await page.getByRole('button', { name: 'Spara rättning' }).click();
    await page.getByRole('button', { name: '✕ Stäng' }).click();
    await expect(page.getByTestId('score-Solo')).toHaveText('85');
    expect(await sbRow(page, 'Solo')).toEqual(['85', '42,5', '2,50', '50 %']);
  });

  // BUGG: replaceDart spelar bara om addDart/enter/exitStegeMode efter den rättade pilen.
  // En rättning av en tidigare runda (editRound) som gjorts mitt i turen tappas tyst.
  test('rättad tidigare runda överlever att man rättar en pil i pågående tur', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S20', 'M', 'M']);
    await dart(page, 'S5');
    await page.getByRole('button', { name: 'Protokoll' }).click();
    await page.getByRole('button', { name: /Solo, 20: 20\. Rätta\./ }).click();
    await page.locator('.edit-darts select').nth(1).selectOption('T20');
    await page.getByRole('button', { name: 'Spara rättning' }).click();
    await page.getByRole('button', { name: '✕ Stäng' }).click();
    await expect(page.getByTestId('score-Solo')).toHaveText('80');
    // Rätta pil 1 i pågående runda: S5 -> D5.
    await page.getByTestId('slot-1').click();
    await page.getByTestId('num-5').click();
    await page.getByTestId('sdt-D').click();
    await shot(page, 'bug-editround-lost');
    await expect(page.getByTestId('score-Solo')).toHaveText('80');
  });

  // BUGG (samma orsak, andra vägen): "‹ Ändra pilar" (removeLastDart) tar bort allt efter sista pilen,
  // så en rättning av en annan spelares runda som gjorts på fältvalsarket försvinner.
  test('rättning av annan spelares runda överlever "‹ Ändra pilar"', async ({ page }) => {
    await freshStart(page);
    await addPlayers(page, ['Anna', 'Bert']);
    await startMatch(page, ['Anna', 'Bert']);
    await round(page, ['S1', 'M', 'M']);
    await round(page, ['S2', 'M', 'M']);
    await round(page, ['S3', 'S4', 'M']); // Anna på fältvalsarket
    await expect(page.getByTestId('choose-4')).toBeVisible();
    await page.getByRole('button', { name: 'Protokoll' }).click();
    await page.getByRole('button', { name: /Bert, 2: 2\. Rätta\./ }).click();
    await page.locator('.edit-darts select').nth(1).selectOption('T2');
    await page.getByRole('button', { name: 'Spara rättning' }).click();
    await page.getByRole('button', { name: '✕ Stäng' }).click();
    await expect(page.getByTestId('score-Bert')).toHaveText('8');
    await page.getByRole('button', { name: '‹ Ändra pilar' }).click();
    await shot(page, 'bug-editround-lost-andra-pilar');
    await expect(page.getByTestId('score-Bert')).toHaveText('8');
  });

  test('avbruten match (menyn och "Starta ny") räknas inte i statistiken', async ({ page }) => {
    await soloMatch(page);
    await round(page, ['S1', 'M', 'M']);
    await page.getByRole('button', { name: 'Meny' }).click();
    await page.getByRole('button', { name: 'Avsluta match' }).click();
    await page.getByRole('dialog', { name: 'Avsluta matchen?' }).getByRole('button', { name: 'Avsluta match' }).click();
    await expect(page.getByRole('button', { name: /Fortsätt match/ })).toHaveCount(0);
    await startMatch(page, ['Solo']);
    await round(page, ['S1', 'M', 'M']);
    await page.getByRole('button', { name: 'Meny' }).click();
    await page.getByRole('button', { name: 'Pausa – till start' }).click();
    await page.getByRole('button', { name: '+ Ny match' }).click();
    await page.getByRole('button', { name: 'Starta ny' }).click();
    await page.getByRole('button', { name: '‹ Tillbaka' }).click();
    await expect(page.getByRole('button', { name: /Fortsätt match/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Statistik' }).click();
    await expect(page.locator('.kpi', { hasText: 'Matcher' })).toHaveCount(0);
  });

  test('avslutad match räknas en gång (Till start direkt)', async ({ page }) => {
    await finishSoloViaImport(page);
    await page.getByRole('button', { name: 'Till start' }).click();
    await page.reload();
    await expectMatches(page, 'Solo', 1);
  });

  test('avslutad match räknas en gång (ångra sista rundan, spela igen, Revansch)', async ({ page }) => {
    await finishSoloViaImport(page);
    await page.getByRole('button', { name: '↶ Ångra sista rundan' }).click();
    await dart(page, 'S20');
    await expect(page.getByRole('heading', { name: 'Matchen är slut' })).toBeVisible();
    await page.getByRole('button', { name: 'Revansch' }).click();
    await expect(page.getByTestId('game')).toBeVisible();
    await page.getByRole('button', { name: 'Meny' }).click();
    await page.getByRole('button', { name: 'Pausa – till start' }).click();
    await expectMatches(page, 'Solo', 1);
  });

  test('avslutad match räknas en gång (omladdning på Matchslut)', async ({ page }) => {
    await finishSoloViaImport(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Fortsätt match/ })).toHaveCount(0);
    await expectMatches(page, 'Solo', 1);
  });

  test('avslutad match räknas en gång (bakåt på Matchslut efter 10 s)', async ({ page }) => {
    test.setTimeout(60_000);
    await finishSoloViaImport(page);
    await page.waitForTimeout(10_500);
    await expect(page.getByRole('button', { name: '↶ Ångra sista rundan' })).toHaveCount(0);
    await page.goBack();
    await expectMatches(page, 'Solo', 1);
  });

  // A15 (beslut 2026-11-29): en enspelarmatch ger ingen vinst i statistiken, men räknas
  // i matcher, snittpoäng och träff%.
  test('A15: enspelarmatch ger 0 vinster men räknas i matcher, snitt och träff%', async ({ page }) => {
    await finishSoloViaImport(page);
    await page.getByRole('button', { name: 'Till start' }).click();
    await page.getByRole('button', { name: 'Statistik' }).click();
    await shot(page, 'a15-solo-stats');
    const kpi = (label: string) => page.locator('.kpi', { hasText: label }).locator('.kpi-value');
    await expect(kpi('Vinster')).toHaveText(/^0 /);
    await expect(kpi('Matcher')).toHaveText('1');
    await expect(kpi('Snittpoäng')).toHaveText('210');
    // 20 träffar av 63 pilar.
    await expect(kpi('Träff %')).toHaveText('31,7 %');
  });

  test('export och import tur och retur bevarar data', async ({ page }) => {
    const ps = profiles(['Anna', 'Bert', 'Cia']);
    await importBackup(page, backup({ players: ps, matches: history(ps, 4) }));
    await page.getByRole('button', { name: 'Statistik' }).click();
    const before = await page.locator('.kpi-grid').innerText();
    await page.getByRole('button', { name: '‹ Tillbaka' }).click();
    await page.getByRole('button', { name: 'Inställningar' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportera backup (JSON)' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^shanghai21-\d{8}\.json$/);
    const file = await download.path();
    // Radera allt och importera filen igen.
    await page.getByRole('button', { name: 'Radera all data' }).click();
    await page.getByRole('button', { name: 'Radera allt' }).click();
    await expect(page.getByText('All data är raderad.')).toBeVisible();
    await page.getByTestId('import-file').setInputFiles(file);
    await expect(page.getByText(/Filen innehåller 3 spelare och 4 matcher/)).toBeVisible();
    await page.getByRole('button', { name: 'Ersätt data' }).click();
    await expect(page.getByText('Importerade 3 spelare och 4 matcher.')).toBeVisible();
    await page.getByRole('button', { name: '‹ Tillbaka' }).click();
    await page.getByRole('button', { name: 'Statistik' }).click();
    expect(await page.locator('.kpi-grid').innerText()).toBe(before);
  });

  test('ogiltig importfil lämnar data orörd', async ({ page }) => {
    const ps = profiles(['Anna']);
    await importBackup(page, backup({ players: ps }));
    await page.getByRole('button', { name: 'Inställningar' }).click();
    await page.getByTestId('import-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nej":1}') });
    await expect(page.getByText(/ingen giltig backup/)).toBeVisible();
    await page.getByRole('button', { name: '‹ Tillbaka' }).click();
    await page.getByRole('button', { name: 'Spelare', exact: true }).click();
    await expect(page.getByRole('button', { name: /^Anna/ })).toBeVisible();
  });

  test('offline: appen startar under /shanghai21/ utan nät', async ({ page, context }) => {
    await gotoStart(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
    await page.goto('./#/statistik');
    await expect(page.getByRole('heading', { name: 'Statistik' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/shanghai21/');
    await context.setOffline(false);
  });
});

async function continueIfStart(page: Page) {
  const cont = page.getByRole('button', { name: /Fortsätt match/ });
  if (await cont.isVisible().catch(() => false)) await cont.click();
  await expect(page.getByTestId('game')).toBeVisible();
}

/** Importerar en enspelarmatch där bara sista pilen (S20 på Stege? nej: på 20) återstår och avslutar den. */
async function finishSoloViaImport(page: Page) {
  const ps = profiles(['Solo']);
  // Fält 1–19 och Stege spelade, 20 kvar. Två pilar på sista rundan kastade.
  let s = createMatch({ players: [{ id: 'p1', name: 'Solo' }] });
  const add = (t: string) => (s = apply(s, { type: 'addDart', dart: parseDart(t) }));
  for (let n = 1; n <= 19; n++) ['S' + n, 'M', 'M'].forEach(add);
  ['M', 'M', 'M'].forEach(add);
  s = apply(s, { type: 'strike', field: 'stege' });
  ['S20', 'M'].forEach(add);
  await importBackup(page, backup({ players: ps, active: saved('solo1', s, 1_730_000_000_000, false) }));
  await continueMatch(page);
  await dart(page, 'M');
  await expect(page.getByRole('heading', { name: 'Matchen är slut' })).toBeVisible();
  await expect(page.getByTestId('winner')).toContainText(`${190 + 20} p`);
}

async function expectMatches(page: Page, name: string, n: number) {
  await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
  await page.getByRole('button', { name: 'Statistik' }).click();
  await page.getByRole('button', { name: new RegExp(name) }).first().click();
  await expect(page.locator('.kpi', { hasText: 'Matcher' }).locator('.kpi-value')).toHaveText(String(n));
}

// ---------------------------------------------------------------------------
// Layout (mätt, inte bara skärmdumpar)
// ---------------------------------------------------------------------------

test.describe('layout', () => {
  /**
   * Beslut (B1): resultattavlan visar högst 5 spelarrader och scrollar så att den aktiva
   * spelaren syns med två grannar ovanför och två under (vid kanterna de fem närmaste).
   */
  async function boardCheck(page: Page) {
    return page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="scoreboard-scroll"]')!.getBoundingClientRect();
      const head = document.querySelector('.scoreboard thead th')!.getBoundingClientRect(); // sticky rubrikrad
      const info = document.querySelector('.round-info')!.getBoundingClientRect();
      const rows = Array.from(document.querySelectorAll('.sb-row'));
      const visible = rows
        .map((r, i) => ({ i, b: r.getBoundingClientRect() }))
        .filter(({ b }) => b.top >= head.bottom - 1 && b.bottom <= scroll.bottom + 1)
        .map(({ i }) => i);
      const active = rows.findIndex((r) => r.getAttribute('aria-current') === 'true');
      return { overlap: Math.round(scroll.bottom - info.top), visible, active, n: rows.length };
    });
  }

  function expectedWindow(active: number, n: number): number[] {
    const first = Math.max(0, Math.min(active - 2, n - 5));
    return [first, first + 1, first + 2, first + 3, first + 4];
  }

  async function eightPlayerGame(page: Page) {
    const ps = profiles(NAMES8);
    const s = createMatch({ players: ps.map((p) => ({ id: p.id, name: p.name })) });
    await importBackup(page, backup({ players: ps, active: saved('lay8', s, 1_740_000_000_000, false) }));
    await continueMatch(page);
  }

  for (const [w, h] of [[412, 915], [412, 800], [360, 800]] as const) {
    test(`8 spelare i ${w}x${h}: ingen överlappning, aktiv spelare syns med grannar`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await eightPlayerGame(page);
      await shot(page, `layout-8p-${w}x${h}`);
      // Spela fram turen till spelare 1..8 och kontrollera fönstret varje gång.
      for (let k = 0; k < 8; k++) {
        await expect(page.locator('tr[aria-current="true"]')).toContainText(NAMES8[k]!);
        await expect
          .poll(async () => {
            const c = await boardCheck(page);
            return { overlap: c.overlap <= 0, visible: c.visible };
          })
          .toEqual({ overlap: true, visible: expectedWindow(k, 8) });
        if (k < 7) await round(page, [`S1`, 'M', 'M']);
      }
      // Fler spelare nedanför/ovanför visas diskret.
      await expect(page.getByTestId('sb-more-above')).toBeVisible();
      // Manuell scroll fungerar, och vid turbyte centreras den aktiva igen.
      await page.getByTestId('scoreboard-scroll').evaluate((el) => el.scrollTo({ top: 0 }));
      await expect.poll(async () => (await boardCheck(page)).visible).toEqual([0, 1, 2, 3, 4]);
      await round(page, ['S1', 'M', 'M']); // Hampus klar → Anna (runda 2)
      await expect.poll(async () => (await boardCheck(page)).visible).toEqual(expectedWindow(0, 8));
    });
  }

  // BUGG: spelarchipsen i Statistik krymper i stället för att scrolla i sidled, så namnen klipps.
  test('Statistik: spelarchipsen visar hela namnet', async ({ page }) => {
    const ps = profiles(NAMES8);
    await importBackup(page, backup({ players: ps, matches: history(ps, 6) }));
    await page.getByRole('button', { name: 'Statistik' }).click();
    await expect(page.locator('.chip-btn').first()).toBeVisible();
    const clipped = await page.locator('.chip-btn').evaluateAll((els) =>
      els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
    );
    await shot(page, 'bug-stat-chips');
    expect(clipped).toEqual([]);
  });

  // BUGG: dnd-kit:s standardtexter för skärmläsare är på engelska och läser upp id:n (uuid).
  test('Matchstart: skärmläsartexter för dragningen är på svenska', async ({ page }) => {
    await freshStart(page);
    await addPlayers(page, ['Anna', 'Bert']);
    await page.getByRole('button', { name: '+ Ny match' }).click();
    for (const n of ['Anna', 'Bert']) await page.getByRole('button', { name: n, exact: true }).click();
    const handle = page.getByRole('button', { name: 'Dra för att flytta Bert' });
    await handle.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Space');
    const texts = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[id^="DndDescribedBy"], [id^="DndLiveRegion"]')).map((e) => e.textContent ?? ''),
    );
    if (SHOTS) {
      // Gör de dolda skärmläsartexterna synliga för skärmdumpen.
      await page.addStyleTag({
        content:
          '[id^="DndDescribedBy"],[id^="DndLiveRegion"]{position:static!important;clip:auto!important;clip-path:none!important;width:auto!important;height:auto!important;overflow:visible!important;white-space:normal!important;display:block!important;background:#ff0;color:#000;padding:8px;font-size:14px}',
      });
      await shot(page, 'bug-dnd-engelska');
    }
    expect(texts.join(' ')).not.toMatch(/press the space bar|Draggable item|droppable area/);
  });
});

// ---------------------------------------------------------------------------
// 4. Dra och släpp på Matchstart
// ---------------------------------------------------------------------------

test.describe('dra och släpp', () => {
  test('pekare: dra sista spelaren först', async ({ page }) => {
    await freshStart(page);
    await addPlayers(page, ['Anna', 'Bert', 'Cia']);
    await page.getByRole('button', { name: '+ Ny match' }).click();
    for (const n of ['Anna', 'Bert', 'Cia']) await page.getByRole('button', { name: n, exact: true }).click();
    const handle = page.getByRole('button', { name: 'Dra för att flytta Cia' });
    const target = page.getByTestId('order-Anna');
    const hb = (await handle.boundingBox())!;
    const tb = (await target.boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2, tb.y + 5, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator('.order-name')).toHaveText(['Cia', 'Anna', 'Bert']);
    // dnd-kit sväljer klick de första ~50 ms efter en dragning (ingen bugg för en människa).
    await page.waitForTimeout(150);
    await page.getByTestId('start-match').click();
    await expectActive(page, 'Cia');
  });

  test('touch: långt tryck och dra i handtaget', async ({ page }) => {
    await freshStart(page);
    await addPlayers(page, ['Anna', 'Bert', 'Cia']);
    await page.getByRole('button', { name: '+ Ny match' }).click();
    for (const n of ['Anna', 'Bert', 'Cia']) await page.getByRole('button', { name: n, exact: true }).click();
    const hb = (await page.getByRole('button', { name: 'Dra för att flytta Anna' }).boundingBox())!;
    const tb = (await page.getByTestId('order-Cia').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const x = hb.x + hb.width / 2;
    let y = hb.y + hb.height / 2;
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart');
    await page.waitForTimeout(350);
    const endY = tb.y + tb.height - 5;
    for (let i = 1; i <= 12; i++) {
      y = hb.y + hb.height / 2 + ((endY - (hb.y + hb.height / 2)) * i) / 12;
      await touch('touchMove');
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
    await expect(page.locator('.order-name')).toHaveText(['Bert', 'Cia', 'Anna']);
  });

  test('▲▼-knapparna ändrar ordningen', async ({ page }) => {
    await freshStart(page);
    await addPlayers(page, ['Anna', 'Bert']);
    await page.getByRole('button', { name: '+ Ny match' }).click();
    for (const n of ['Anna', 'Bert']) await page.getByRole('button', { name: n, exact: true }).click();
    await expect(page.getByRole('button', { name: 'Flytta upp Anna' })).toBeDisabled();
    await page.getByRole('button', { name: 'Flytta upp Bert' }).click();
    await expect(page.locator('.order-name')).toHaveText(['Bert', 'Anna']);
  });
});

// ---------------------------------------------------------------------------
// 1. Visuell kontroll (QA_SCREENS=1)
// ---------------------------------------------------------------------------

/** Mätningar som skärmdumpar inte avslöjar: små träffytor, sidscroll, tavla som scrollar. */
async function audit(page: Page, label: string): Promise<string[]> {
  return page.evaluate((label) => {
    const out: string[] = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 1) out.push(`${label}: sidled-scroll ${document.documentElement.scrollWidth} > ${vw}`);
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"], select, input, a'))) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || el.classList.contains('sr-only')) continue;
      if (el.closest('svg')) continue; // tavlans sektorer är kilformade, bbox säger inget
      if (r.width < 47.5 || r.height < 47.5) {
        const t = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30);
        out.push(`${label}: liten träffyta ${Math.round(r.width)}x${Math.round(r.height)} "${t}"`);
      }
      if (r.right > vw + 1 || r.left < -1) out.push(`${label}: utanför skärmen "${(el.textContent || '').trim().slice(0, 30)}"`);
    }
    const sb = document.querySelector<HTMLElement>('.scoreboard');
    if (sb && sb.scrollHeight > sb.clientHeight + 1) out.push(`${label}: resultattavlan scrollar ${sb.scrollHeight} > ${sb.clientHeight}`);
    const game = document.querySelector<HTMLElement>('.game');
    if (game && document.documentElement.scrollHeight > window.innerHeight + 1)
      out.push(`${label}: sidan scrollar vertikalt ${document.documentElement.scrollHeight} > ${window.innerHeight}`);
    if (sb) {
      for (const el of Array.from(sb.querySelectorAll<HTMLElement>('td, th'))) {
        if (el.scrollWidth > el.clientWidth + 1 && !el.classList.contains('c-name')) out.push(`${label}: klippt cell "${el.textContent}"`);
      }
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button'))) {
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible')
        out.push(`${label}: klippt knapptext "${(el.textContent || '').trim().slice(0, 40)}"`);
    }
    return out;
  }, label);
}

const VIEWPORTS = [
  { w: 412, h: 915 },
  { w: 360, h: 800 },
];
const THEMES = ['pub', 'ljust'] as const;

test.describe('skärmdumpar', () => {
  test.use({ deviceScaleFactor: 1 });
for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    test(`skärmdumpar ${vp.w}x${vp.h} ${theme}`, async ({ page }) => {
      test.skip(!SHOTS, 'Kör med QA_SCREENS=1');
      test.setTimeout(300_000);
      await page.setViewportSize({ width: vp.w, height: vp.h });
      const tag = `${vp.w}-${theme}`;
      const issues: string[] = [];
      const snap = async (name: string) => {
        await shot(page, `${tag}-${name}`);
        issues.push(...(await audit(page, `${tag}-${name}`)));
      };

      // Tom start.
      await gotoStart(page);
      if (theme === 'ljust') {
        await page.getByRole('button', { name: 'Inställningar' }).click();
        await page.getByRole('radio', { name: /Ljust/ }).click();
        await page.getByRole('button', { name: '‹ Tillbaka' }).click();
      }
      await snap('01-start-tom');

      const ps8 = profiles(NAMES8);
      const hist = history(ps8, 12);
      const ref = (n: number) => ps8.slice(0, n).map((p) => ({ id: p.id, name: p.name }));

      // Statistik efter flera matcher.
      await importBackup(page, backup({ players: ps8, matches: hist, theme }));
      await page.getByRole('button', { name: 'Inställningar' }).click();
      await snap('02-installningar');
      await page.getByTestId('import-file').setInputFiles({
        name: 'b.json',
        mimeType: 'application/json',
        buffer: Buffer.from(backup({ players: ps8, matches: hist, theme })),
      });
      await snap('03-import-bekrafta');
      await page.getByRole('button', { name: 'Avbryt' }).click();
      await page.getByRole('button', { name: '‹ Tillbaka' }).click();

      await page.getByRole('button', { name: 'Statistik' }).click();
      await snap('04-stat-spelare');
      await page.mouse.wheel(0, 2000);
      await snap('04b-stat-spelare-scroll');
      await page.getByRole('tab', { name: 'Topplista' }).click();
      await snap('05-stat-topplista');
      await page.getByRole('tab', { name: 'Inbördes' }).click();
      await snap('06-stat-inbordes');
      await page.getByRole('tab', { name: 'Utveckl.' }).click();
      await snap('07-stat-utveckling');
      await page.getByRole('button', { name: '‹ Tillbaka' }).click();

      await page.getByRole('button', { name: 'Spelare', exact: true }).click();
      await snap('08-spelare');
      await page.getByRole('button', { name: /^Anna/ }).click();
      await snap('09-spelare-redigera');
      await page.keyboard.press('Escape');
      await page.goto('./');
      await page.getByRole('button', { name: '+ Ny match' }).click();
      await snap('10-matchstart');

      // Spelvy med 1, 4 och 8 spelare.
      for (const n of [1, 4, 8]) {
        const live = generate(ref(n), 7 + n, 6);
        await importBackup(page, backup({ players: ps8, matches: hist, active: saved(`live${n}`, live, 1_740_000_000_000, false), theme }));
        if (n === 8) await snap('11-start-pagaende');
        await continueMatch(page);
        await snap(`12-spel-${n}p`);
        if (n !== 8 && n !== 4) continue;
        // S/D/T-arket.
        await page.getByTestId('num-20').click();
        await snap(`13-sdt-${n}p`);
        await page.getByTestId('sdt-T').click();
        await dart(page, 'S19');
        await snap(`14-tva-pilar-${n}p`);
        await dart(page, 'M');
        await snap(`15-faltval-${n}p`);
        await page.getByRole('button', { name: '‹ Ändra pilar' }).click();
        await page.getByTestId('undo').click();
        await page.getByTestId('undo').click();
        await round(page, ['S1', 'S2', 'M']);
        await snap(`16-strykning-${n}p`);
        await page.getByRole('button', { name: '‹ Ändra pilar' }).click();
        await page.getByTestId('undo').click();
        await page.getByTestId('undo').click();
        // Stegeläge.
        await page.getByRole('button', { name: 'STEGE' }).click();
        await ladderDart(page, 20, 'T');
        await snap(`17-stege-kastar-${n}p`);
        await ladderDart(page, 1, 'D');
        await ladderDart(page, 18);
        await snap(`18-stege-efter-1-${n}p`);
        await page.getByTestId('stege-fortsatt').click();
        for (const s of [4, 13, 6]) await ladderDart(page, s);
        await page.getByTestId('stege-fortsatt').click();
        await ladderDart(page, 10, 'T');
        await snap(`19-stege-omg3-kastar-${n}p`);
        await ladderDart(page, 15);
        await ladderDart(page, 2, 'D');
        await snap(`20-stege-efter-3-${n}p`);
        await page.getByTestId('stege-stanna').click();
        await snap(`21-efter-stanna-${n}p`);
        await page.getByRole('button', { name: 'Protokoll' }).click();
        await snap(`22-protokoll-${n}p`);
        await page.getByRole('button', { name: '✕ Stäng' }).click();
        await page.getByRole('button', { name: 'Meny' }).click();
        await snap(`23-meny-${n}p`);
        await page.getByRole('button', { name: 'Fortsätt spela' }).click();
      }

      // Matchslut med 8 och med 2 spelare (en ensam vinnare i båda).
      for (const n of [8, 2]) {
        const full = generate(ref(n), n === 2 ? 3 : 11);
        // Ta bort sista spelarens sista runda (sista händelserna) genom att spela om utan dem.
        let cut = full.events.length;
        let st = full;
        while (st.finished) {
          cut--;
          st = replayPrefix(full, cut);
        }
        await importBackup(page, backup({ players: ps8, matches: hist, active: saved(`end${n}`, st, 1_750_000_000_000, false), theme }));
        await continueMatch(page);
        for (const e of full.events.slice(cut)) await replayUi(page, e);
        await expect(page.getByRole('heading', { name: 'Matchen är slut' })).toBeVisible();
        await snap(`24-matchslut-${n}p`);
        if (n === 8) {
          await page.getByRole('button', { name: 'Visa protokoll' }).click();
          await snap('25-matchslut-protokoll');
          await page.getByRole('button', { name: '✕ Stäng' }).click();
        }
      }

      if (issues.length) console.log(`AUDIT ${tag}\n` + [...new Set(issues)].join('\n'));
    });
  }
}
});

function replayPrefix(full: MatchState, n: number): MatchState {
  let s = createMatch(full.setup);
  for (const e of full.events.slice(0, n)) s = apply(s, e);
  return s;
}

async function replayUi(page: Page, e: MatchEvent) {
  if (e.type === 'addDart') {
    const d = e.dart;
    if (d.section === 'miss') await page.getByTestId('miss').click();
    else if (d.section === 'bull') throw new Error('bull stöds inte här');
    else if (await page.getByTestId('ladder-board').isVisible().catch(() => false)) await ladderDart(page, d.section, d.mult);
    else await dart(page, `${d.mult}${d.section}`);
  } else if (e.type === 'stegeStop') await page.getByTestId('stege-stanna').click();
  else if (e.type === 'stegeContinue') await page.getByTestId('stege-fortsatt').click();
  else if (e.type === 'chooseField') {
    if (await page.getByTestId(`choose-${String(e.field)}`).isVisible().catch(() => false))
      await page.getByTestId(`choose-${String(e.field)}`).click();
  } else if (e.type === 'strike') await page.getByTestId(`strike-${String(e.field)}`).click();
}


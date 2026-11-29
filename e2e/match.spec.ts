import { expect, test } from '@playwright/test';
import { addPlayers, dart, expectActive, freshStart, ladderDart, round, startMatch } from './helpers.ts';

test.use({ reducedMotion: 'reduce' });

test('hel match med 2 spelare från start till slut', async ({ page }) => {
  test.setTimeout(180_000);
  await freshStart(page);
  await addPlayers(page, ['Anna', 'Bertil']);
  await startMatch(page, ['Anna', 'Bertil']);

  // Rundor 1–20: träffa målet (lägsta lediga siffra) så att bara ett fält är möjligt.
  for (let r = 1; r <= 20; r++) {
    await expect(page.getByTestId('round-title')).toHaveText(`Runda ${r} / 21`);
    await expectActive(page, 'Anna');
    await expect(page.getByTestId('target')).toHaveText(`Mål: ${r}`);
    // Nytt flöde: siffra, S/D/T och sedan Nästa (resten av rundan blir miss).
    await page.getByTestId(`num-${r}`).click();
    await page.getByTestId(r === 1 ? 'sdt-D' : 'sdt-S').click();
    await page.getByTestId('next').click();
    await expectActive(page, 'Bertil');
    await page.getByTestId(`num-${r}`).click();
    await page.getByTestId('sdt-S').click();
    await page.getByTestId('next').click();

    if (r === 10) {
      // Matchen sparas efter varje händelse och kan återupptas.
      await page.reload();
      await expect(page.getByTestId('round-title')).toHaveText('Runda 11 / 21');
      // Bakåtknappen efter omladdning visar menyn i stället för att lämna appen.
      await page.goBack();
      await expect(page.getByRole('dialog', { name: 'Meny' })).toBeVisible();
      await page.getByRole('button', { name: 'Fortsätt spela' }).click();
      // Pausa till start och fortsätt därifrån.
      await page.getByRole('button', { name: 'Meny' }).click();
      await page.getByRole('button', { name: 'Pausa – till start' }).click();
      await page.getByRole('button', { name: /Fortsätt match/ }).click();
      await expect(page.getByTestId('round-title')).toHaveText('Runda 11 / 21');
      await expectActive(page, 'Anna');
    }
  }

  // Runda 21: bara Stege är ledigt. 20-1-18 startar stegen automatiskt.
  await expect(page.getByTestId('target')).toHaveText('Mål: Stege');
  for (const name of ['Anna', 'Bertil']) {
    await expectActive(page, name);
    await round(page, ['S20', 'S1', 'S18']);
    await page.getByTestId('stege-stanna').click();
  }

  // Anna: 2 + (2..20) + 39 = 250, Bertil: 210 + 39 = 249 (stegen 20+1+18).
  await expect(page.getByRole('heading', { name: 'Matchen är slut' })).toBeVisible();
  await expect(page.getByTestId('winner')).toContainText('ANNA VANN');
  await expect(page.getByTestId('winner')).toContainText('250 p');

  // Ångra sista rundan på matchslut, spela den igen och avsluta.
  await page.getByRole('button', { name: '↶ Ångra sista rundan' }).click();
  await expectActive(page, 'Bertil');
  await page.getByTestId('stege-stanna').click();
  await expect(page.getByTestId('winner')).toContainText('ANNA VANN');

  await page.getByRole('button', { name: 'Till start' }).click();
  await expect(page.getByRole('button', { name: /Fortsätt match/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Statistik' }).click();
  await expect(page.locator('.kpi', { hasText: 'Matcher' })).toContainText('1');
  await expect(page.locator('.kpi', { hasText: 'Bästa match' })).toContainText('250');
});

test('stegeläge: lås, tre grannar, fortsätt, stanna', async ({ page }) => {
  await freshStart(page);
  await addPlayers(page, ['Cissi']);
  await startMatch(page, ['Cissi']);

  await page.getByRole('button', { name: 'STEGE' }).click();
  await expect(page.getByTestId('ladder-board')).toBeVisible();
  await expect(page.getByTestId('num-1')).toHaveCount(0);

  await ladderDart(page, 5, 'T');
  await ladderDart(page, 20);
  await ladderDart(page, 1, 'D');
  // Giltig start: Stege väljs automatiskt, inget fältval.
  await expect(page.getByText('Välj fält för rundan')).toHaveCount(0);
  await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (37 p)'); // T5 + S20 + D1

  await page.getByTestId('stege-fortsatt').click();
  await expect(page.getByText(/STEGE · omgång 2/)).toBeVisible();
  await ladderDart(page, 12);
  await ladderDart(page, 18);
  await ladderDart(page, 9);
  await expect(page.getByTestId('stege-stanna')).toHaveText('STANNA (76 p)'); // + 12 + 18 + 9
  await page.getByTestId('stege-stanna').click();

  await expect(page.getByTestId('score-Cissi')).toHaveText('76');
  await expect(page.getByTestId('round-title')).toHaveText('Runda 2 / 21');
  await expect(page.getByRole('button', { name: /Stege ✓ 76/ })).toBeDisabled();
});

test('stegeläge: ogiltig start ger vanligt fältval', async ({ page }) => {
  await freshStart(page);
  await addPlayers(page, ['Cissi']);
  await startMatch(page, ['Cissi']);
  await page.getByRole('button', { name: 'STEGE' }).click();
  await ladderDart(page, 20);
  await ladderDart(page, 1);
  await ladderDart(page, 4);
  await expect(page.getByText(/Ingen giltig stege/)).toBeVisible();
  await page.getByTestId('choose-20').click();
  await expect(page.getByTestId('score-Cissi')).toHaveText('20');
});

test('bakåtknappen lämnar inte en pågående match', async ({ page }) => {
  await freshStart(page);
  await addPlayers(page, ['Cissi']);
  await startMatch(page, ['Cissi']);
  await round(page, ['S5', 'M', 'M'].slice(0, 3) as [string, string, string]);
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Meny' })).toBeVisible();
  await expect(page.getByTestId('game')).toBeVisible();
  await page.getByRole('button', { name: 'Fortsätt spela' }).click();
  await expect(page.getByTestId('score-Cissi')).toHaveText('5');
});

test('snabb inmatning: ett tryck per pil, byte av siffra, Nästa och ångra', async ({ page }) => {
  await freshStart(page);
  await addPlayers(page, ['Anna', 'Bertil']);
  await startMatch(page, ['Anna', 'Bertil']);

  // Samma siffra: siffran ligger kvar, ett tryck per pil.
  await page.getByTestId('num-20').click();
  await page.getByTestId('sdt-S').click();
  await page.getByTestId('sdt-T').click();
  await expect(page.getByTestId('slot-2')).toContainText('T20');
  await expect(page.getByRole('dialog', { name: 'Pil 3 av 3: 20' })).toBeVisible();
  // Byte av siffra mitt i rundan: "Byt siffra" stänger kortet, sedan väljs en ny siffra.
  await page.getByTestId('byt-siffra').click();
  await expect(page.getByTestId('sdt-S')).toHaveCount(0);
  await page.getByTestId('num-5').click();
  await page.getByTestId('sdt-S').click();
  await expect(page.getByTestId('choose-20')).toContainText('80 p');
  await page.getByTestId('choose-20').click();
  await expectActive(page, 'Bertil');
  await expect(page.getByTestId('sdt-S')).toHaveCount(0); // kortet stängt vid ny spelare

  // Nästa efter 1 pil: 2 missar, rundan förs in automatiskt.
  await dart(page, 'T3');
  await page.getByTestId('next').click();
  await expectActive(page, 'Anna');
  await expect(page.getByTestId('score-Bertil')).toHaveText('9');

  // Ångra efter Nästa: tillbaka till Bertils runda med 1 pil.
  await expect(page.getByTestId('undo')).toHaveAccessibleName('Ångra Nästa');
  await page.getByTestId('undo').click();
  await expectActive(page, 'Bertil');
  await expect(page.getByTestId('slot-1')).toContainText('T3');
  await expect(page.getByTestId('slot-2')).toContainText('·');
  await expect(page.getByTestId('score-Bertil')).toHaveText('0');

  // Nästa i stegeläget är avstängd.
  await page.getByTestId('undo').click();
  await page.getByRole('button', { name: 'STEGE' }).click();
  await expect(page.getByTestId('next')).toBeDisabled();
});

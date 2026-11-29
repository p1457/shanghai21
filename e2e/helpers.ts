import { expect, type Page } from '@playwright/test';

/** Varje test får en ny webbläsarkontext, alltså tom IndexedDB. */
export async function freshStart(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
}

export async function addPlayers(page: Page, names: string[]): Promise<void> {
  await page.getByRole('button', { name: 'Spelare', exact: true }).click();
  for (const name of names) {
    await page.getByRole('button', { name: '+ Lägg till spelare' }).click();
    await page.getByTestId('player-name').fill(name);
    await page.getByTestId('player-save').click();
    await expect(page.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await page.getByRole('button', { name: '‹ Tillbaka' }).click();
}

export async function startMatch(page: Page, names: string[]): Promise<void> {
  await page.getByRole('button', { name: '+ Ny match' }).click();
  for (const name of names) {
    const chip = page.getByRole('button', { name, exact: true });
    if ((await chip.getAttribute('aria-pressed')) !== 'true') await chip.click();
  }
  await page.getByTestId('start-match').click();
  await expect(page.getByTestId('game')).toBeVisible();
}

/** En pil: 'M', 'S20', 'D5', 'T19'. */
export async function dart(page: Page, d: string): Promise<void> {
  if (d === 'M') {
    await page.getByTestId('miss').click();
    return;
  }
  const m = d[0]!;
  const n = d.slice(1);
  // S/D/T-kortet ligger kvar med förra siffran: samma siffra = ett tryck, annars "Byt siffra".
  const card = page.getByRole('dialog', { name: /av 3:/ });
  if (await card.isVisible()) {
    const title = (await card.getByRole('heading').textContent({ timeout: 2000 }).catch(() => '')) ?? '';
    if (title.trim().endsWith(`: ${n}`)) {
      await page.getByTestId(`sdt-${m}`).click();
      return;
    }
    if (await card.isVisible()) await page.getByTestId('byt-siffra').click();
  }
  await page.getByTestId(`num-${n}`).click();
  await page.getByTestId(`sdt-${m}`).click();
}

export async function round(page: Page, darts: [string, string, string]): Promise<void> {
  for (const d of darts) await dart(page, d);
}

/** Stegpil på SVG-tavlan: sektion + S/D/T. */
export async function ladderDart(page: Page, section: number, mult: 'S' | 'D' | 'T' = 'S'): Promise<void> {
  const board = page.getByTestId('ladder-board');
  await board.getByRole('button', { name: new RegExp(`^${section}(,|$)`) }).click();
  await page.getByTestId(`sdt-${mult}`).click();
}

export async function expectActive(page: Page, name: string): Promise<void> {
  await expect(page.locator('tr[aria-current="true"]')).toContainText(name);
}

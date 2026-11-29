import { test, expect } from '@playwright/test';

test('startsidan visar appnamnet', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Shanghai 21' })).toBeVisible();
});

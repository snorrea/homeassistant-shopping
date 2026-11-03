import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const shotDir = resolve('artifacts/screenshots');
mkdirSync(shotDir, { recursive: true });

test.describe('household list intake card', () => {
  test('bulk import with preview', async ({ page }, testInfo) => {
    await page.goto('/');
    const card = page.locator('household-list-intake-card');
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Add to list' })).toBeVisible();
    await expect(card.locator('.item-row')).toHaveCount(0);

    const draft = card.locator('#hl-draft');
    await draft.fill('- Bread\n- Butter\n- Milk');
    await card.getByRole('button', { name: 'Add to list' }).click();
    await expect(card.getByRole('dialog', { name: 'Import preview' })).toBeVisible();
    await expect(card.getByText('duplicates skipped')).toBeVisible();
    await card.getByRole('button', { name: 'Confirm import' }).click();
    await expect(card.getByRole('dialog', { name: 'Import preview' })).toHaveCount(0);
    await expect(draft).toHaveValue('');

    await page.screenshot({
      path: resolve(shotDir, `intake-${testInfo.project.name}.png`),
      fullPage: true,
    });
  });

  test('offline state preserves draft and disables writes', async ({ page }) => {
    await page.goto('/?offline=1');
    const card = page.locator('household-list-intake-card');
    await expect(card.getByText(/offline/i)).toBeVisible();
    const draft = card.locator('#hl-draft');
    await draft.fill('Apples');
    await expect(card.getByRole('button', { name: 'Add to list' })).toBeDisabled();
    await expect(draft).toHaveValue('Apples');
  });

  test('empty backend list still allows add', async ({ page }) => {
    await page.goto('/?empty=1');
    const card = page.locator('household-list-intake-card');
    await card.locator('#hl-draft').fill('Only milk');
    await card.getByRole('button', { name: 'Add to list' }).click();
    await expect(card.locator('#hl-draft')).toHaveValue('');
  });

  test('dark theme remains legible without fixed white backgrounds', async ({ page }) => {
    await page.goto('/?theme=dark');
    const card = page.locator('household-list-intake-card');
    await expect(card).toBeVisible();
    const bg = await card.locator('.card').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toBe('rgb(255, 255, 255)');
  });

  test('mobile viewport keeps controls reachable without horizontal overflow', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-iphone', 'iphone project only');
    await page.goto('/');
    const card = page.locator('household-list-intake-card');
    await expect(card).toBeVisible();
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
    const target = card.getByRole('button', { name: 'Add to list' });
    const box = await target.boundingBox();
    expect(box).toBeTruthy();
    expect(box!.height).toBeGreaterThanOrEqual(40);
  });
});

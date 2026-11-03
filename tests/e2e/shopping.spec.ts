import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const shotDir = resolve('artifacts/screenshots');
mkdirSync(shotDir, { recursive: true });

test.describe('household lists card', () => {
  test('bulk import with preview, complete and undo', async ({ page }, testInfo) => {
    await page.goto('/');
    const card = page.locator('household-lists-card');
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Shopping' })).toBeVisible();
    await expect(card.getByText('2 items')).toBeVisible();

    const draft = card.locator('#hl-draft');
    await draft.fill('- Bread\n- Butter\n- Milk');
    await card.getByRole('button', { name: 'Add to list' }).click();
    await expect(card.getByRole('dialog', { name: 'Import preview' })).toBeVisible();
    await expect(card.getByText('duplicates skipped')).toBeVisible();
    await card.getByRole('button', { name: 'Confirm import' }).click();
    await expect(card.getByText('Bread')).toBeVisible();
    await expect(card.getByText('Butter')).toBeVisible();

    await card.getByRole('button', { name: 'Mark Bread complete' }).click();
    await expect(card.getByRole('button', { name: 'Mark Bread complete' })).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Undo' })).toBeVisible();
    await card.getByRole('button', { name: 'Undo' }).click();
    await expect(card.getByRole('button', { name: 'Mark Bread complete' })).toBeVisible();

    await page.screenshot({
      path: resolve(shotDir, `shopping-${testInfo.project.name}.png`),
      fullPage: true,
    });
  });

  test('offline state preserves draft and disables writes', async ({ page }) => {
    await page.goto('/?offline=1');
    const card = page.locator('household-lists-card');
    await expect(card.getByText(/offline/i)).toBeVisible();
    const draft = card.locator('#hl-draft');
    await draft.fill('Apples');
    await expect(card.getByRole('button', { name: 'Add to list' })).toBeDisabled();
    await expect(draft).toHaveValue('Apples');
  });

  test('empty state is distinct and add remains available', async ({ page }) => {
    await page.goto('/?empty=1');
    const card = page.locator('household-lists-card');
    await expect(card.getByText(/list is empty/i)).toBeVisible();
    await card.locator('#hl-draft').fill('Only milk');
    await card.getByRole('button', { name: 'Add to list' }).click();
    await expect(card.getByText('Only milk')).toBeVisible();
  });

  test('dark theme remains legible without fixed white backgrounds', async ({ page }) => {
    await page.goto('/?theme=dark');
    const card = page.locator('household-lists-card');
    await expect(card).toBeVisible();
    const bg = await card.locator('.card').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toBe('rgb(255, 255, 255)');
  });

  test('mobile viewport keeps controls reachable without horizontal overflow', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-iphone', 'iphone project only');
    await page.goto('/');
    const card = page.locator('household-lists-card');
    await expect(card).toBeVisible();
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
    const target = card.getByRole('button', { name: 'Mark Milk complete' });
    const box = await target.boundingBox();
    expect(box).toBeTruthy();
    expect(box!.height).toBeGreaterThanOrEqual(40);
  });
});

import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const shotDir = resolve('artifacts/screenshots');
mkdirSync(shotDir, { recursive: true });

test.describe('Paste & Shop', () => {
  test('bulk import with preview', async ({ page }, testInfo) => {
    await page.goto('/');
    const card = page.locator('household-list-intake-card');
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Add to list' })).toBeVisible();
    await expect(card.locator('.item-row')).toHaveCount(0);

    const draft = card.locator('#hl-draft');
    await draft.fill('- Bread\n- Butter\n- Milk');
    await card.getByRole('button', { name: 'Add to list' }).click();
    const preview = page.getByRole('dialog', { name: 'Import preview' });
    await expect(preview).toBeVisible();
    await expect(preview.getByText('duplicate skipped')).toBeVisible();
    await preview.getByRole('button', { name: 'Confirm import' }).click();
    await expect(preview).toBeHidden();
    await expect(draft).toHaveValue('');

    await card.screenshot({ path: resolve(shotDir, `intake-${testInfo.project.name}.png`) });
  });

  test('configures a to-do list and title in the card editor', async ({ page }) => {
    await page.goto('/?editor');
    const editor = page.locator('household-list-intake-card-editor');
    const entity = editor.getByLabel('To-do list', { exact: true });
    await expect(entity.locator('option')).toHaveCount(2);
    await entity.selectOption('todo.pantry');
    await editor.getByLabel('Title (optional)').fill('Pantry restock');
    await editor.getByLabel('Title (optional)').press('Tab');
    const config = await page.evaluate(() => Reflect.get(window, '__editedConfig'));
    expect(config).toEqual({
      type: 'custom:household-list-intake-card',
      entity: 'todo.pantry',
      title: 'Pantry restock',
      grid_options: { columns: 6 },
    });
    await expect(editor.getByLabel('Hide completed items')).toHaveCount(0);
  });

  test('selects the control language without losing the list or dashboard settings', async ({
    page,
  }) => {
    await page.goto('/?editor');
    const editor = page.locator('household-list-intake-card-editor');
    await editor.getByLabel('To-do list', { exact: true }).selectOption('todo.pantry');
    const language = editor.getByLabel('Language', { exact: true });
    await expect(language).toHaveValue('en');
    await expect(language.locator('option')).toHaveText([
      'English',
      'Français',
      'Deutsch',
      'Norsk bokmål',
      'Íslenska',
      'Føroyskt',
    ]);
    await language.selectOption('fo');
    await expect(editor.getByLabel('Mál', { exact: true })).toHaveValue('fo');
    await expect(editor.getByLabel('Heiti (valfrítt)')).toHaveAttribute(
      'placeholder',
      'Legg afturat listanum',
    );
    const config = await page.evaluate(() => Reflect.get(window, '__editedConfig'));
    expect(config).toMatchObject({
      language: 'fo',
      entity: 'todo.pantry',
      grid_options: { columns: 6 },
    });
  });

  test('registers one picker entry when two resource URLs load the bundle', async ({ page }) => {
    await page.goto('/');
    const entries = await page.evaluate(async () => {
      const secondUrl = '/household-list-intake-card.js?v=other';
      await import(secondUrl);
      return (Reflect.get(window, 'customCards') as { type: string }[]).filter(
        (item) => item.type === 'household-list-intake-card',
      );
    });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      name: 'Paste & Shop',
      description: expect.stringContaining('Each line'),
    });
    const icon = page.locator('household-list-intake-card .header img');
    await expect(icon).toHaveAttribute('alt', '');
    await expect(icon).toHaveAttribute('src', /^data:image\/svg/);
    await expect
      .poll(() => icon.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('preview contains keyboard focus and Escape restores it', async ({ page }, testInfo) => {
    await page.goto('/?theme=dark');
    const card = page.locator('household-list-intake-card');
    await card.getByRole('textbox', { name: 'Add items' }).fill('Rugbrød\nÆbler\nMilk');
    const add = card.getByRole('button', { name: 'Add to list' });
    await add.click();
    const dialog = page.getByRole('dialog', { name: 'Import preview' });
    await expect(dialog.getByText('Rugbrød')).toBeVisible();
    await expect(dialog.getByText('Æbler')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      await expect(add).not.toBeFocused();
      await expect(card.getByRole('textbox', { name: 'Add items' })).not.toBeFocused();
    }
    await page.screenshot({
      path: resolve(shotDir, `preview-${testInfo.project.name}.png`),
      fullPage: true,
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(add).toBeFocused();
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

// The 3D nonogram editor: draw a layer, get clues, resize, test play, draft.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

const READY = 'Eindeutig und ohne Raten lösbar.';

/** Drags over the layer grid from one cell to another (6 columns). */
async function draw (page, from, to) {
  const box = await page.locator('svg.main-grid').boundingBox();
  const cell = (box.width - 2) / 6;
  const at = ([x, y]) => [box.x + (x + 0.5) * cell, box.y + (y + 0.5) * cell];
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 4 });
  await page.mouse.up();
}

test('drawing a layer gives clues, and the figure can be test-played', async ({ page }) => {
  await page.goto('/nonogram3d-create');
  await expect(page.getByRole('button', { name: 'Probespielen' })).toBeDisabled();
  await draw(page, [1, 1], [4, 4]);
  await expect(page.getByText(READY)).toBeVisible();
  await expect(page.getByText(/\d+ von 108 Reihen haben eine Zahl/)).toBeVisible();

  // Making the box shallower keeps the front layer.
  const depth = page.getByLabel('Tiefe');
  await depth.fill('2');
  await depth.press('Tab');
  await expect(page.getByText('Schicht 1 von 2')).toBeVisible();
  await expect(page.getByText(READY)).toBeVisible();

  await page.getByRole('button', { name: 'Probespielen' }).click();
  await expect(page.locator('.play-card canvas')).toBeVisible();
  await expect(page.locator('.editor-layout')).toBeHidden();
  await page.getByRole('button', { name: 'Zurück zum Editor' }).click();
  await expect(page.locator('.model-view')).toBeVisible();
});

test('a figure that needs guessing gets a one-cube correction', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('logivilia:nonogram3d-draft', JSON.stringify({
    name: 'X', fills: ['#d92d3a'], model: [[[1, 0], [0, 1]], [[0, 1], [1, 0]]], shown: null, seed: 1, keep: 0.6
  })));
  await page.goto('/nonogram3d-create');
  await expect(page.getByText('8 Würfel bleiben offen')).toBeVisible();
  await page.getByRole('button', { name: 'Korrekturen vorschlagen' }).click();
  await page.locator('.fix-list button').first().click();
  await expect(page.getByText(READY)).toBeVisible();
});

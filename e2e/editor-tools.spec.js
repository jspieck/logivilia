// The puzzle editors' Bildstudio, selection tools and "Schwerer machen".
const path = require('path');
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

const EDITORS = [
  { type: 'nonogram', url: '/nonogram-create' },
  { type: 'linelog', url: '/linelog-create' },
  { type: 'blocklog', url: '/blocklog-create' }
];

const PARROT = path.join(__dirname, '../backend/seed/motifs/papagei.svg');

/** Opens the Bildstudio with a picture. */
async function openStudio (page, url) {
  await page.goto(url);
  await page.getByRole('button', { name: 'Bild importieren' }).click();
  const studio = page.locator('.studio');
  await expect(studio.getByRole('heading', { name: 'Bild in Rätsel verwandeln' })).toBeVisible();
  await expect(page.locator('.editor-layout')).toBeHidden();
  const width = async () => Math.round((await studio.boundingBox()).width);
  const before = await width();
  await studio.locator('input[type=file]').setInputFiles(PARROT);
  await expect(studio.locator('.settings')).toBeVisible();
  expect(await width(), 'as wide as before the picture').toBe(before);
  // Colourful, so it starts with three colours.
  await expect(studio.locator('.palette-row input')).toHaveCount(3);
  return studio;
}
/** Moves a slider as a drag would. */
const slide = (studio, label, value) => studio.getByLabel(label).evaluate((el, v) => {
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, String(value));

const grid = page => page.locator('.editor-layout svg').first();
/** Centre of a cell of the 15 x 15 nonogram editor. */
async function cellAt (page, x, y) {
  const box = await page.locator('svg.main-grid').boundingBox();
  const cell = (box.width - 1) / 15;
  return [box.x + (x + 0.5) * cell, box.y + (y + 0.5) * cell];
}

for (const { type, url } of EDITORS) {
  test(`${type}: a picture from the Bildstudio lands in the editor`, async ({ page }) => {
    const studio = await openStudio(page, url);
    await slide(studio, 'Größe', 20);
    await expect(studio.locator('.settings .slider').first()).toContainText('20 ×');
    await slide(studio, 'Farben', 2);
    await expect(studio.locator('.palette-row input')).toHaveCount(2);
    await studio.getByRole('button', { name: 'In den Editor übernehmen' }).click();
    await expect(studio).toBeHidden();
    await expect(grid(page)).toBeVisible();
    await expect(page.locator('.size-row input').first()).toHaveValue('20');
    await expect(page.locator('.editor-layout').getByLabel('Farbe 2')).toBeVisible();

    // The studio keeps its picture and settings.
    await page.getByRole('button', { name: 'Bild importieren' }).click();
    await expect(studio.locator('.settings .slider').first()).toContainText('20 ×');
    await studio.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(grid(page)).toBeVisible();
  });
}

test('an own picture file is converted, a broken one is refused', async ({ page }) => {
  const studio = await openStudio(page, '/nonogram-create');
  const file = studio.locator('input[type=file]');
  await file.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('no picture') });
  await expect(studio.getByRole('alert')).toBeVisible();
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#fff"/><rect x="20" y="20" width="40" height="40" fill="#1e40af"/></svg>';
  await file.setInputFiles({ name: 'square.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
  await expect(studio.locator('.palette-row input')).toHaveCount(1);
  await expect(studio.getByRole('alert')).toHaveCount(0);
  await expect(studio.locator('.status')).toContainText('Genau eine Lösung');
});

test('studio: nothing moves while the settings change', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  const studio = await openStudio(page, '/nonogram-create');
  // All eight colours fit side by side.
  await slide(studio, 'Farben', 8);
  const swatches = await studio.locator('.palette-row input').evaluateAll(list => list.map(el => el.getBoundingClientRect()).map(b => [b.left, b.right]));
  swatches.slice(1).forEach(([left], i) => expect(left).toBeGreaterThan(swatches[i][1]));
  await slide(studio, 'Farben', 3);
  const status = studio.locator('.status');
  await expect(status).toContainText(/Lösung/);
  const parts = ['.source-canvas', '.stage canvas', '.status', '.presets', '.settings', '.settings hr >> nth=0', '.preset >> nth=3', '.preset canvas >> nth=1'];
  const places = async () => Object.fromEntries(await Promise.all(parts.map(async part => [part, await studio.locator(part).boundingBox()])));
  const before = await places();
  for (const [label, values] of [['Größe', [12, 31, 47, 88, 30]], ['Farben', [1, 8, 2, 5]], ['Toleranz', [0, 60, 16]]]) {
    for (const value of values) {
      await slide(studio, label, value);
      await page.waitForTimeout(60);
      expect(await places(), `${label} ${value}`).toEqual(before);
    }
  }
  await studio.getByRole('button', { name: 'Aus', exact: true }).click();
  await page.waitForTimeout(700);
  expect(await places(), 'background off').toEqual(before);
});

test('studio: the crop frame applies when it is let go, and can be moved', async ({ page }) => {
  const studio = await openStudio(page, '/nonogram-create');
  await studio.getByRole('button', { name: 'Ganzes Bild' }).click();
  const size = studio.locator('.settings .slider').first().locator('.value');
  await expect(size).toHaveText('30 × 30');
  const box = await studio.locator('.source-canvas').boundingBox();
  const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  await page.mouse.move(...at(0.1, 0.1));
  await page.mouse.down();
  await page.mouse.move(...at(0.9, 0.5), { steps: 5 });
  await expect(size).toHaveText('30 × 30');
  await page.mouse.up();
  await expect(size).toHaveText('30 × 15');
  // Moving keeps the size, pulling a corner changes it.
  await page.mouse.move(...at(0.5, 0.3));
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.6), { steps: 5 });
  await page.mouse.up();
  await expect(size).toHaveText('30 × 15');
  await page.mouse.move(...at(0.9, 0.8));
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.8), { steps: 5 });
  await page.mouse.up();
  await expect(size).toHaveText('30 × 30');
});

test('nonogram: the pen comes first, and dragging it fills a rectangle', async ({ page }) => {
  await page.goto('/nonogram-create');
  const pen = page.locator('.canvas-card [role=radio]').first();
  await expect(pen).toContainText('Stift');
  await expect(pen).toHaveAttribute('aria-checked', 'true');
  await page.locator('svg.main-grid').scrollIntoViewIfNeeded();
  await page.mouse.move(...await cellAt(page, 2, 2));
  await page.mouse.down();
  await page.mouse.move(...await cellAt(page, 9, 9), { steps: 3 });
  await page.mouse.move(...await cellAt(page, 5, 4), { steps: 3 });
  await expect(page.locator('.hover-label')).toContainText('4 × 3');
  await page.mouse.up();
  await page.keyboard.press('z');
  await page.mouse.click(...await cellAt(page, 5, 2));
  await expect(page.locator('.selection-bar')).toContainText('12 Felder');
});

test('nonogram: select, move, recolour, undo', async ({ page }) => {
  await page.goto('/nonogram-create');
  await expect(page.locator('.status-line')).toContainText('Noch leer');
  await page.locator('svg.main-grid').scrollIntoViewIfNeeded();
  const drag = async (from, to) => {
    await page.mouse.move(...await cellAt(page, ...from));
    await page.mouse.down();
    await page.mouse.move(...await cellAt(page, ...to), { steps: 4 });
    await page.mouse.up();
  };
  await drag([2, 2], [4, 3]);
  await page.keyboard.press('z');
  const bar = page.locator('.selection-bar');
  const top = async () => (await page.locator('svg.main-grid').boundingBox()).y;
  const before = await top();
  await page.mouse.click(...await cellAt(page, 3, 3));
  await expect(bar).toContainText('6 Felder');
  expect(await top(), 'the grid stays where it is').toBe(before);

  // Dragging the selection moves it; the wand then finds it at its new place.
  await page.keyboard.press('a');
  await drag([1, 1], [5, 4]);
  await expect(bar).toContainText('20 Felder');
  await drag([3, 3], [8, 8]);
  await page.keyboard.press('Escape');
  await page.keyboard.press('z');
  await page.mouse.click(...await cellAt(page, 8, 8));
  await expect(bar).toContainText('6 Felder');
  await page.keyboard.press('Delete');
  await expect(page.locator('.status-line')).toContainText('Noch leer');
  await page.keyboard.press('Control+z');
  await expect(page.locator('.status-line')).not.toContainText('Noch leer');
});

test('nonogram: "Schwerer machen" raises the score and can be compared', async ({ page }) => {
  const studio = await openStudio(page, '/nonogram-create');
  await slide(studio, 'Größe', 15);
  await studio.getByRole('button', { name: 'In den Editor übernehmen' }).click();
  const card = page.locator('.card', { has: page.getByRole('heading', { name: 'Schwerer machen' }) });
  const unique = page.getByRole('button', { name: 'Eindeutig machen' });
  const start = card.getByRole('button', { name: 'Schwerer machen' });
  await expect(async () => {
    if (await unique.isVisible()) await unique.click();
    await expect(start).toBeEnabled({ timeout: 2000 });
  }).toPass({ timeout: 12000 });
  await start.click();
  await expect(card.getByRole('button', { name: 'Anhalten' })).toBeVisible();
  await expect(card.locator('.note')).toContainText(/Von .* auf .* Punkte/, { timeout: 12000 });
  await expect(card.getByRole('button', { name: 'Vorher' })).toBeVisible();
});

test('the label in the first column does not flicker', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto('/nonogram-create');
  await expect(page.locator('svg.main-grid')).toBeVisible();
  const label = page.locator('.hover-label text');
  for (const row of [0, 7]) {
    const [x, y] = await cellAt(page, 0, row);
    const seen = new Set();
    for (let step = 0; step < 12; step++) {
      await page.mouse.move(x - 6 + step, y);
      seen.add(await label.textContent());
    }
    expect([...seen]).toEqual([`1, ${row + 1}`]);
  }
  // A drag along the first column stays in it.
  const [x, y] = await cellAt(page, 0, 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(...await cellAt(page, 0, 5), { steps: 6 });
  await expect(label).toHaveText('1 × 4');
  await page.mouse.up();
});

for (const { type, url } of EDITORS) {
  test(`${type}: the picture stays as a template behind the drawing`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1100 });
    const studio = await openStudio(page, url);
    await slide(studio, 'Größe', 20);
    await studio.getByRole('button', { name: 'In den Editor übernehmen' }).click();
    const photo = page.locator('image.photo');
    await expect(photo).toHaveAttribute('href', /^data:image\/jpeg/);
    const cells = page.locator('.main-grid rect[fill^="#"]');
    const before = await cells.count();

    // It can be faded and hidden.
    await page.getByLabel('Deckkraft der Vorlage').fill('80');
    await expect(photo).toHaveAttribute('opacity', '0.8');
    await page.keyboard.press('v');
    await expect(photo).toHaveCount(0);
    await page.getByRole('button', { name: 'Vorlage', exact: true }).click();
    await expect(photo).toHaveCount(1);

    // "Vom Bild" brings rubbed out cells back.
    const box = await page.locator('.main-grid').boundingBox();
    const drag = async () => {
      await page.mouse.move(box.x + box.width * 0.3, box.y + 60);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.7, box.y + 200, { steps: 5 });
      await page.mouse.up();
    };
    await page.getByRole('radio', { name: 'Radierer' }).click();
    await drag();
    expect(await cells.count()).toBeLessThan(before);
    await page.getByRole('radio', { name: 'Vom Bild' }).click();
    await drag();
    await expect(cells).toHaveCount(before);

    await page.getByRole('button', { name: 'Vorlage entfernen' }).click();
    await expect(photo).toHaveCount(0);
    await expect(page.getByRole('radio', { name: 'Vom Bild' })).toHaveCount(0);
  });
}

test('studio: colour styles, the brush, and a picture only to trace', async ({ page }) => {
  const studio = await openStudio(page, '/nonogram-create');
  const colours = () => studio.locator('.palette-row input').evaluateAll(list => list.map(el => el.value).join());
  await expect(studio.getByRole('button', { name: 'Natürlich' })).toHaveAttribute('aria-pressed', 'true');
  const natural = await colours();
  await studio.getByRole('button', { name: 'Abendrot' }).click();
  await expect.poll(colours).not.toBe(natural);
  await studio.getByRole('button', { name: 'Schwarz-weiß' }).click();
  await expect(studio.locator('.palette-row input')).toHaveCount(1);
  await studio.getByRole('button', { name: 'Natürlich' }).click();
  await expect.poll(colours).toBe(natural);

  // No control sticks out of its card.
  await studio.getByText('Feineinstellung').click();
  const outside = await studio.locator('.card input[type=range]').evaluateAll(list => list.filter(el => el.getBoundingClientRect().right > el.closest('.card').getBoundingClientRect().right - 10).length);
  expect(outside).toBe(0);

  // Rubbing out all of it leaves nothing; one step back brings it back.
  await studio.getByRole('button', { name: 'Radieren', exact: true }).click();
  await studio.getByLabel('Pinsel').fill('12');
  const box = await studio.locator('.source-canvas').boundingBox();
  await page.mouse.move(box.x + 2, box.y + 2);
  await page.mouse.down();
  for (let y = 0.05; y < 1; y += 0.12) {
    await page.mouse.move(box.x + 2, box.y + box.height * y);
    await page.mouse.move(box.x + box.width - 2, box.y + box.height * y);
  }
  await page.mouse.up();
  await expect(studio.locator('.status')).toContainText('nichts zu sehen');
  await studio.getByRole('button', { name: 'Letzten Strich zurücknehmen' }).click();
  await expect.poll(colours).toBe(natural);

  await studio.getByRole('button', { name: 'Nur als Vorlage' }).click();
  await expect(page.locator('image.photo')).toHaveCount(1);
  await expect(page.locator('.size-row input').first()).toHaveValue('15');
  await expect(page.locator('.main-grid rect[fill="#000000"]')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Vom Bild' })).toHaveCount(0);
  // Still there after a reload.
  await page.reload();
  await expect(page.locator('image.photo')).toHaveCount(1);
});

// Fixes from play-testing the live site (December 2026). Each test pins one
// reported problem, so it cannot come back unnoticed.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

/** Centre of grid cell (x, y) of an SVG grid that is `cols` x `rows` cells. */
async function cellCenter (grid, cols, rows, x, y) {
  const box = await grid.boundingBox();
  const cell = (box.width - 1) / cols;
  return { x: box.x + (x + 0.5) * cell, y: box.y + (y + 0.5) * cell };
}

// Position on the page (not the viewport, which moves when a click scrolls).
const pageBox = locator => locator.evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left + window.scrollX), y: Math.round(r.top + window.scrollY) };
});
const top = async locator => (await pageBox(locator)).y;
const left = async locator => (await pageBox(locator)).x;

/** A fresh account, logged in for `page` (its own address: registrations are limited per IP). */
async function loggedIn (page, request, name, ip) {
  const res = await request.post('/api/register', {
    headers: { 'X-Forwarded-For': ip },
    data: { username: name, email: `${name}@example.com`, password: 'e2e-pass1' }
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const { token, user } = await res.json();
  await page.addInitScript(state => {
    if (!sessionStorage.getItem('logivilia-store')) sessionStorage.setItem('logivilia-store', JSON.stringify(state));
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'light');
  }, { token, user, isUserLoggedIn: true });
  return user;
}

// --- Logikrätsel ---------------------------------------------------------------

test('logical: "Prüfen" does not move the grid', async ({ page }) => {
  await page.goto('/puzzle/3');
  const grid = page.locator('svg.logic-grid');
  await expect(grid).toBeVisible();
  const before = await top(grid);
  await page.locator('.logic-grid-wrap').getByRole('button', { name: 'Prüfen' }).click();
  await expect(page.locator('.logic-grid-wrap .board-message')).not.toBeEmpty();
  expect(await top(grid)).toBe(before);
});

test('logical: undo takes the answer of a "yes" mark out of the table', async ({ page }) => {
  await page.goto('/puzzle/3');
  const surface = page.locator('svg.logic-grid .input-surface');
  await expect(surface).toBeVisible();
  const answer = page.locator('.solution-table tbody tr').first().locator('select').first();
  await expect(answer).toHaveValue('');

  // Top-left cell: first value of category 0 with the first of category 1.
  await surface.scrollIntoViewIfNeeded();
  const box = await surface.boundingBox();
  await page.mouse.click(box.x + 14, box.y + 14);
  await expect(answer).not.toHaveValue('');

  await page.getByTitle('Rückgängig (Strg+Z)').click();
  await expect(answer).toHaveValue('');
  await page.getByTitle(/Wiederholen/).click();
  await expect(answer).not.toHaveValue('');
});

// --- Nonogram ------------------------------------------------------------------

test('nonogram: the grid size is shown while playing', async ({ page }) => {
  await page.goto('/puzzle/4');
  await expect(page.locator('.board .grid-size')).toHaveText('12 × 12');
});

test('nonogram editor: drawing does not move the grid, the size is shown', async ({ page }) => {
  await page.goto('/nonogram-create');
  const grid = page.locator('svg.main-grid');
  await expect(grid).toBeVisible();
  await expect(page.locator('.grid-size')).toContainText('15 × 15');
  // Loaded and fitted to the screen (the status follows the first analysis).
  await expect(page.locator('.status-line')).toContainText('Noch leer');
  await grid.scrollIntoViewIfNeeded();
  const at = { x: await left(grid), y: await top(grid) };

  // Every other cell of a row and a column: 8 clue numbers each.
  for (let k = 0; k < 15; k += 2) {
    const a = await cellCenter(grid, 15, 15, k, 0);
    await page.mouse.click(a.x, a.y);
    const b = await cellCenter(grid, 15, 15, 0, k);
    await page.mouse.click(b.x, b.y);
  }
  expect({ x: await left(grid), y: await top(grid) }).toEqual(at);
  // And taking them back neither.
  const c = await cellCenter(grid, 15, 15, 2, 0);
  await page.mouse.click(c.x, c.y, { button: 'right' });
  expect({ x: await left(grid), y: await top(grid) }).toEqual(at);
});

test('nonogram editor: test play replaces the editor, and a coloured background shows', async ({ page }) => {
  await page.goto('/nonogram-create');
  const grid = page.locator('.editor-layout svg.main-grid');
  await expect(grid).toBeVisible();
  // White pixels on a blue background.
  await page.getByLabel('Farbe 1').fill('#ffffff');
  await page.getByLabel('Hintergrund').fill('#1e88e5');
  const cell = await cellCenter(grid, 15, 15, 3, 3);
  await page.mouse.click(cell.x, cell.y);

  await page.getByRole('button', { name: 'Probespielen' }).click();
  const play = page.locator('.play-card');
  await expect(play).toBeVisible();
  await expect(page.locator('.editor-layout')).toBeHidden();
  const fill = await play.locator('.board-bg').evaluate(el => getComputedStyle(el).fill);
  expect(fill).toBe('rgb(30, 136, 229)');

  await play.getByRole('button', { name: 'Zurück zum Editor' }).click();
  await expect(play).toBeHidden();
  await expect(page.locator('.editor-layout')).toBeVisible();
});

// --- Account -------------------------------------------------------------------

test('forgot password: the e-mail can be entered', async ({ page }) => {
  await page.goto('/forgot');
  const email = page.getByPlaceholder('ihre@email.de');
  await expect(email).toBeVisible();
  await email.fill('someone@example.com');
  await expect(page.getByRole('button', { name: 'Zurücksetzen' })).toBeEnabled();
});

test('a login reaches the other open tabs', async ({ context, request }) => {
  const res = await request.post('/api/register', {
    headers: { 'X-Forwarded-For': '10.68.0.1' },
    data: { username: 'tabsync', email: 'tabsync@example.com', password: 'e2e-pass1' }
  });
  expect(res.ok(), await res.text()).toBeTruthy();

  const other = await context.newPage();
  await other.goto('/datenschutz');
  await expect(other.locator('.login-button')).toBeVisible();

  const page = await context.newPage();
  await page.goto('/login');
  const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Anmeldung' }) });
  await form.locator('input[type="email"]').fill('tabsync@example.com');
  await form.locator('input[type="password"]').fill('e2e-pass1');
  await form.locator('input[type="password"]').press('Enter');
  await expect(page.locator('.login-button')).toBeHidden();

  // The tab that was open already is logged in now...
  await expect(other.locator('.login-button')).toBeHidden();
  await expect.poll(() => other.evaluate(() => JSON.parse(sessionStorage.getItem('logivilia-store') || '{}').user?.username))
    .toBe('tabsync');
  // ...and so is one opened afterwards.
  const later = await context.newPage();
  await later.goto('/datenschutz');
  await expect.poll(() => later.evaluate(() => JSON.parse(sessionStorage.getItem('logivilia-store') || '{}').user?.username))
    .toBe('tabsync');
});

test('profile settings: leaving with unsaved changes asks first', async ({ page, request }) => {
  const user = await loggedIn(page, request, 'unsaved', '10.69.0.1');
  await page.goto(`/user/${user.id}/einstellungen/profil`);
  await page.getByLabel('Wohnort').fill('Bonn');

  // Cancel: stay, the change is still there.
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('link', { name: /Konto & Sicherheit/ }).click();
  await expect(page).toHaveURL(/einstellungen\/profil$/);
  await expect(page.getByLabel('Wohnort')).toHaveValue('Bonn');

  // OK: leave.
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('link', { name: /Konto & Sicherheit/ }).click();
  await expect(page).toHaveURL(/einstellungen\/konto$/);

  // Saved changes don't ask.
  await page.goto(`/user/${user.id}/einstellungen/profil`);
  await page.getByLabel('Wohnort').fill('Köln');
  await page.getByRole('button', { name: 'Profil speichern' }).click();
  await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
  let asked = false;
  page.once('dialog', dialog => { asked = true; dialog.dismiss(); });
  await page.getByRole('link', { name: /Konto & Sicherheit/ }).click();
  await expect(page).toHaveURL(/einstellungen\/konto$/);
  expect(asked).toBe(false);
});

// --- Overview tables ---------------------------------------------------------------

test.describe('overview paging', () => {
  // The app's service worker would answer the list requests itself, past page.route.
  test.use({ serviceWorkers: 'block' });

  test('overview: the "next page" arrow stays put while paging', async ({ page }) => {
    // Pretend there are many puzzles, so there are many pages.
    await page.route(/\/api\/puzzles\?/, async (route) => {
      // Every page shows the rows of the real first page.
      const url = new URL(route.request().url());
      const pageNo = Number(url.searchParams.get('page')) || 1;
      url.searchParams.set('page', '1');
      const response = await route.fetch({ url: url.toString() });
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, page: pageNo, total: 500 } });
    });
    await page.goto('/nonogram-overview');
    // The cookie note covers the bottom of the page.
    await page.getByRole('button', { name: 'Verstanden' }).click();
    const next = page.getByRole('button', { name: 'Nächste Seite' });
    await expect(next).toBeVisible();
    const at = await left(next);
    for (let pageNo = 2; pageNo <= 6; pageNo++) {
      await next.click();
      await expect(page).toHaveURL(new RegExp(`page=${pageNo}`));
      expect(await left(next)).toBe(at);
    }
  });
});

test('overview: filter dropdowns are readable in light mode on a dark system', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark', locale: 'de-DE' });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  await page.goto('/nonogram-overview');
  const select = page.getByRole('combobox', { name: 'Schwierigkeit' });
  await expect(select).toBeVisible();
  const style = await select.evaluate(el => {
    const cs = getComputedStyle(el);
    return { color: cs.color, scheme: cs.colorScheme };
  });
  expect(style.scheme).toBe('light');
  expect(style.color).not.toBe('rgb(255, 255, 255)');
  await context.close();
});

// User area Phase 4 – Erfolge, XP, Level: solving all three types on one day
// gives Triathlon Bronze; the Erfolge tab shows it, it can be pinned to the
// Vitrine, and the header and Übersicht show level, XP and the new tier
// (docs/USER_AREA_PLAN.md).
const { test, expect } = require('@playwright/test');
const seedLogicals = require('../backend/seed/logicals.json');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

test('achievements: Erfolge tab, pinning, header and overview', async ({ page, request }) => {
  // An own account, independent of the other specs.
  const res = await request.post('/api/register', {
    data: { username: 'achiever', email: 'achiever@example.com', password: 'e2e-pass1' }
  });
  expect(res.ok()).toBeTruthy();
  const { token, user } = await res.json();
  const headers = { Authorization: `Bearer ${token}` };

  // One puzzle of each type (the fixtures of e2e/server.js).
  const list = await (await request.get('/api/puzzles')).json();
  const items = Array.isArray(list) ? list : list.items;
  const byName = name => items.find(p => p.name === name);
  const answers = [
    [byName('E2E Nonogramm'), [[1, 0], [1, 1]]],
    [byName('E2E Linelog'), [[1, 1, 1]]],
    [items.find(p => p.type === 'logical'), seedLogicals[0].solution]
  ];
  for (const [puzzle, answer] of answers) {
    expect(puzzle, 'fixture puzzle').toBeTruthy();
    const solve = await request.post(`/api/puzzles/${puzzle.id}/solve`, { headers, data: { answer, seconds: 30 } });
    expect(solve.ok(), await solve.text()).toBeTruthy();
  }

  await page.addInitScript(state => {
    if (!sessionStorage.getItem('logivilia-store')) sessionStorage.setItem('logivilia-store', JSON.stringify(state));
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'light');
  }, { token, user, isUserLoggedIn: true });

  // Erfolge: Triathlon Bronze, 1 of 48 tiers.
  await page.goto(`/user/${user.id}/erfolge`);
  await expect(page.getByText('1 von 48 erreicht')).toBeVisible();
  const triathlon = page.locator('[data-badge="tri"]');
  await expect(triathlon.locator('.ua-tier-pill')).toHaveText('Bronze');
  // 40 XP for the tier + 3 × 5 XP for the solves.
  await expect(page.locator('.xp-text')).toHaveText('55 / 100 XP bis Lv 2');
  await expect(page.locator('.level-badge')).toHaveText('Lv 1');

  // Badges without a tier cannot be pinned.
  await expect(page.getByRole('button', { name: 'Harte Nuss in der Vitrine anheften' })).toBeDisabled();

  // Pin Triathlon; it stays after a reload and shows in the Vitrine.
  await page.getByRole('button', { name: 'Triathlon in der Vitrine anheften' }).click();
  await expect(page.getByRole('button', { name: 'Triathlon von der Vitrine lösen' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Angeheftet: 1 von 3')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Angeheftet: 1 von 3')).toBeVisible();
  await expect(page.locator('.showcase').getByRole('img', { name: 'Triathlon' })).toBeVisible();

  // Category filter.
  await page.getByRole('button', { name: 'Schwierigkeit' }).click();
  await expect(page.locator('[data-badge]')).toHaveCount(4);
  await expect(triathlon).toHaveCount(0);

  // Übersicht: the new tier in the feed and a "Nächster Erfolg" card.
  await page.getByRole('link', { name: 'Übersicht' }).click();
  await expect(page.getByRole('link', { name: '„Triathlon“ auf Bronze' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nächster Erfolg' })).toBeVisible();

  const me = await (await request.get('/api/users/me', { headers })).json();
  expect(me.pinnedAchievements).toEqual(['tri']);
});

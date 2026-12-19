// User area Phase 5 – Öffentliches Profil: a logged-in visitor sees the
// public profile with "Du vs.", Zuletzt gelöst and the Vitrine, follows the
// player and reports the profile; a guest sees no comparison; the owner's
// "Öffentliches Profil ansehen" shows the banner with Folgen disabled
// (docs/USER_AREA_PLAN.md).
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

async function register (request, username) {
  const res = await request.post('/api/register', {
    data: { username, email: `${username}@example.com`, password: 'e2e-pass1' }
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return res.json();
}

async function signIn (context, { token, user }) {
  await context.addInitScript(state => {
    if (!sessionStorage.getItem('logivilia-store')) sessionStorage.setItem('logivilia-store', JSON.stringify(state));
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'light');
  }, { token, user, isUserLoggedIn: true });
}

test('public profile: visitor view, follow, report, guest and owner preview', async ({ browser, request }) => {
  const owner = await register(request, 'profilowner');
  const visitor = await register(request, 'profilvisitor');

  // The owner solves the tiny fixture nonogram (e2e/server.js).
  const list = await (await request.get('/api/puzzles')).json();
  const items = Array.isArray(list) ? list : list.items;
  const nonogram = items.find(p => p.name === 'E2E Nonogramm');
  const solve = await request.post(`/api/puzzles/${nonogram.id}/solve`, {
    headers: { Authorization: `Bearer ${owner.token}` },
    data: { answer: [[1, 0], [1, 1]], seconds: 42 }
  });
  expect(solve.ok(), await solve.text()).toBeTruthy();

  // Logged-in visitor.
  const visitorContext = await browser.newContext();
  await signIn(visitorContext, visitor);
  const page = await visitorContext.newPage();
  page.on('pageerror', err => { throw err; });
  await page.goto(`/user/${owner.user.id}`);

  await expect(page.getByRole('heading', { name: 'profilowner', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Rätsel von profilowner' })).toBeVisible();
  await expect(page.getByText('profilowner hat noch keine Rätsel veröffentlicht.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Du vs. profilowner' })).toBeVisible();
  await expect(page.getByTestId('compare')).toContainText('Nonogramme gelöst');
  const recent = page.getByTestId('recent-solves');
  await expect(recent.getByRole('link', { name: 'E2E Nonogramm' })).toBeVisible();
  await expect(recent).toContainText('0:42');
  await expect(page.getByTestId('vitrine')).toContainText('Noch keine Erfolge in der Vitrine.');
  // No tabs for visitors.
  await expect(page.getByRole('link', { name: 'Statistiken' })).toHaveCount(0);

  // Follow and unfollow.
  const follow = page.getByRole('button', { name: 'Folgen', exact: true });
  await follow.click();
  await expect(page.getByRole('button', { name: 'Folgst du ✓' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('followers')).toContainText('1 Follower');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Folgst du ✓' })).toBeVisible();

  // Report.
  await page.getByRole('button', { name: 'Profil melden' }).click();
  await page.getByLabel('Text unter „Über mich“').check();
  await page.getByLabel('Kurze Beschreibung (freiwillig)').fill('Test-Meldung');
  await page.getByRole('button', { name: 'An das Team senden' }).click();
  await expect(page.getByText('Danke! Deine Meldung ist beim Team angekommen.')).toBeVisible();
  await page.getByRole('button', { name: 'Profil melden' }).click();
  await page.getByRole('button', { name: 'An das Team senden' }).click();
  await expect(page.getByText('Du hast das schon gemeldet. Das Team kümmert sich darum.')).toBeVisible();
  await visitorContext.close();

  // Guest: profile without the comparison; Folgen leads to the login.
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(`/user/${owner.user.id}`);
  await expect(guest.getByRole('heading', { name: 'Rätsel von profilowner' })).toBeVisible();
  await expect(guest.getByTestId('followers')).toContainText('1 Follower');
  await expect(guest.getByTestId('compare')).toHaveCount(0);
  await guest.getByRole('button', { name: 'Folgen', exact: true }).click();
  await expect(guest).toHaveURL(/\/login\?redirect=/);
  await guestContext.close();

  // Owner: public preview with the banner; Folgen is disabled there.
  const ownerContext = await browser.newContext();
  await signIn(ownerContext, owner);
  const own = await ownerContext.newPage();
  await own.goto(`/user/${owner.user.id}?ansicht=oeffentlich`);
  await expect(own.getByText('So sehen andere Spieler dein Profil.')).toBeVisible();
  await expect(own.getByRole('link', { name: 'Ändern, was sichtbar ist' })).toBeVisible();
  await expect(own.getByRole('button', { name: 'Folgen', exact: true })).toBeDisabled();
  await expect(own.getByTestId('compare')).toHaveCount(0);
  // The follower list in Settings › Benachrichtigungen.
  await own.getByTestId('followers').getByRole('link').click();
  await expect(own.getByRole('heading', { name: '1 Follower' })).toBeVisible();
  await expect(own.locator('#follower').getByText('profilvisitor')).toBeVisible();
  await ownerContext.close();
});

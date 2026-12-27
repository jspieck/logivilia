// User area Phase 3 – Einstellungen: profile picture and header colour,
// dark mode, and the device list (docs/USER_AREA_PLAN.md).
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

test('settings: avatar, dark mode and devices', async ({ page, request }) => {
  // It runs while the whole suite starts: on a busy machine each answer of
  // the server can take seconds.
  test.slow();
  const patient = { timeout: 15000 };

  // An own account, so this test does not depend on account.spec.js (which
  // deletes the shared e2e user).
  const res = await request.post('/api/register', {
    data: { username: 'settingsuser', email: 'settings@example.com', password: 'e2e-pass1' }
  });
  expect(res.ok()).toBeTruthy();
  const { token, user } = await res.json();
  await page.addInitScript(state => {
    if (!sessionStorage.getItem('logivilia-store')) sessionStorage.setItem('logivilia-store', JSON.stringify(state));
    // Follow the light default regardless of the test browser.
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', 'light');
  }, { token, user, isUserLoggedIn: true });

  // Profil: pick the fox and the forest header, save.
  await page.goto(`/user/${user.id}/einstellungen/profil`);
  await page.getByRole('radio', { name: 'Fuchs' }).click();
  await page.getByRole('radio', { name: 'Wald' }).click();
  await page.getByRole('button', { name: 'Profil speichern' }).click();
  const saved = page.getByText('Änderungen gespeichert.');
  await expect(saved).toBeVisible(patient);
  await expect(page.locator('.profile-header img')).toHaveAttribute('src', /Fuchs/);

  // Rätsel-Einstellungen: dark mode, kept after a reload.
  await page.getByRole('link', { name: /Rätsel-Einstellungen/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // Reloading earlier would cancel the save.
  await expect(saved).toBeVisible(patient);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true');

  // Konto & Sicherheit: this device is listed; signing out everywhere ends the session.
  await page.getByRole('link', { name: /Konto & Sicherheit/ }).click();
  await expect(page.getByText('Dieses Gerät')).toBeVisible(patient);
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Überall abmelden' }).click();
  await expect(page).toHaveURL(/\/login$/, patient);
  // The connection from the registration has been idle for seconds: the server
  // may close it just as it is used again (ECONNRESET), then try once more.
  const me = await request.get('/api/users/me', { headers: { Authorization: `Bearer ${token}` }, maxRetries: 2 });
  expect(me.status()).toBe(403);
});

test.describe('profile form', () => {
  // The service worker would answer GET /users/me itself, past page.route.
  test.use({ serviceWorkers: 'block' });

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
    }, { token, user, isUserLoggedIn: true });
    return { token, user };
  }

  test('settings: a late refresh of the user keeps unsaved profile edits', async ({ page, request }) => {
    const { token, user } = await loggedIn(page, request, 'laterefresh', '10.69.0.7');

    // App.vue refreshes the stored user on start: hold that answer back.
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/api/users/me', async (route) => {
      await held;
      await route.continue();
    });

    await page.goto(`/user/${user.id}/einstellungen/profil`);
    const city = page.getByLabel('Wohnort');
    const bio = page.getByLabel('Über mich');
    const save = page.getByRole('button', { name: 'Profil speichern' });
    await city.fill('Bonn ');
    await page.getByRole('radio', { name: 'Fuchs' }).click();

    // Meanwhile another device changed the text and the city.
    const other = await request.patch(`/api/users/${user.id}`, {
      headers: { Authorization: `Bearer ${token}` }, data: { bio: 'Vom Handy', city: 'Berlin' }, maxRetries: 2
    });
    expect(other.ok(), await other.text()).toBeTruthy();
    // The account has no language yet, so the refresh also saves it: the
    // store gets a new user twice.
    const localeSaved = page.waitForResponse(r => r.request().method() === 'PATCH' && r.url().endsWith(`/users/${user.id}`));
    release();
    await localeSaved;

    // Untouched fields follow the refresh, edited ones stay.
    await expect(bio).toHaveValue('Vom Handy');
    await expect(city).toHaveValue('Bonn ');
    await expect(page.getByRole('radio', { name: 'Fuchs' })).toHaveAttribute('aria-checked', 'true');

    // They still count as unsaved.
    let question = '';
    page.once('dialog', (dialog) => { question = dialog.message(); dialog.dismiss(); });
    await page.getByRole('link', { name: /Konto & Sicherheit/ }).click();
    await expect.poll(() => question).not.toBe('');
    await expect(page).toHaveURL(/einstellungen\/profil$/);

    // Saved: the form shows what the server stored (trimmed) and is clean.
    await save.click();
    await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
    await expect(city).toHaveValue('Bonn');
    await expect(bio).toHaveValue('Vom Handy');
    await expect(page.locator('.profile-header img')).toHaveAttribute('src', /Fuchs/);
    await expect(save).toBeDisabled();
  });

  test('settings: a late answer to another save keeps the saved profile', async ({ page, request }) => {
    const { user } = await loggedIn(page, request, 'lateanswer', '10.69.0.8');

    // The first visit saves the language. Hold back its answer, which holds
    // the user as it was before the profile is saved.
    let release;
    const held = new Promise(resolve => { release = resolve; });
    let answered;
    const localeStored = new Promise(resolve => { answered = resolve; });
    await page.route(`**/api/users/${user.id}`, async (route) => {
      const sent = route.request();
      if (sent.method() !== 'PATCH' || !sent.postDataJSON().preferences) return route.continue();
      const response = await route.fetch();
      answered();
      await held;
      await route.fulfill({ response });
    });

    await page.goto(`/user/${user.id}/einstellungen/profil`);
    await localeStored;
    await page.getByRole('radio', { name: 'Fuchs' }).click();
    await page.getByRole('button', { name: 'Profil speichern' }).click();
    await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();

    release();
    // The language has reached the store, the avatar is still the saved one.
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('logivilia-store')).user.preferences.locale)).toBe('de');
    await expect(page.locator('.profile-header img')).toHaveAttribute('src', /Fuchs/);
    await expect(page.getByRole('radio', { name: 'Fuchs' })).toHaveAttribute('aria-checked', 'true');
  });
});

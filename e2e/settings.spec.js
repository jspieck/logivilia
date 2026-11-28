// User area Phase 3 – Einstellungen: profile picture and header colour,
// dark mode, and the device list (docs/USER_AREA_PLAN.md).
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

test('settings: avatar, dark mode and devices', async ({ page, request }) => {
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
  await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
  await expect(page.locator('.profile-header img')).toHaveAttribute('src', /Fuchs/);

  // Rätsel-Einstellungen: dark mode, kept after a reload.
  await page.getByRole('link', { name: /Rätsel-Einstellungen/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true');

  // Konto & Sicherheit: this device is listed; signing out everywhere ends the session.
  await page.getByRole('link', { name: /Konto & Sicherheit/ }).click();
  await expect(page.getByText('Dieses Gerät')).toBeVisible();
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Überall abmelden' }).click();
  await expect(page).toHaveURL(/\/login$/);
  const me = await request.get('/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
  expect(me.status()).toBe(403);
});

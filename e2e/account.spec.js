// Account pages added for GDPR (audit B15): privacy page, verification
// banner, data export and account deletion in the own settings (Meine Daten).
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

test('privacy page is linked from the footer', async ({ page }) => {
  await page.goto('/');
  // The storage notice covers the footer until it is accepted.
  await page.getByRole('button', { name: 'Verstanden' }).click();
  await page.locator('footer').getByRole('link', { name: 'Datenschutz' }).click();
  await expect(page.getByRole('heading', { name: 'Datenschutz', exact: true })).toBeVisible();
  await expect(page.getByText('Meine Daten')).toBeVisible();
});

test('login page: Enter in the password field logs in', async ({ page, request }) => {
  // An own account (the shared e2e user is deleted by the test below); its
  // own address, because registrations are limited per IP.
  const res = await request.post('/api/register', {
    headers: { 'X-Forwarded-For': '10.67.0.1' },
    data: { username: 'enterlogin', email: 'enterlogin@example.com', password: 'e2e-pass1' }
  });
  expect(res.ok(), await res.text()).toBeTruthy();

  await page.goto('/login?redirect=/datenschutz');
  const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Anmeldung' }) });
  await form.locator('input[type="email"]').fill('enterlogin@example.com');
  await form.locator('input[type="password"]').fill('e2e-pass1');
  await form.locator('input[type="password"]').press('Enter');
  // The redirect target, not the login page (whose query also ends in /datenschutz).
  await expect(page).toHaveURL(/\/datenschutz$/);
  await expect(page).not.toHaveURL(/\/login/);
  // Logged in: the store (persisted in sessionStorage) holds the user.
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('logivilia-store') || '{}').user?.username))
    .toBe('enterlogin');
});

test('an invalid verification link says so', async ({ page }) => {
  await page.goto('/verify/0000');
  await expect(page.getByText('Der Bestätigungslink ist ungültig')).toBeVisible();
});

test('own profile: unverified banner, data download and account deletion', async ({ page, request }) => {
  const login = await request.post('/api/login', { data: { email: 'e2e@example.com', password: 'e2e-pass1' } });
  expect(login.ok()).toBeTruthy();
  const { token, user } = await login.json();
  // Log in the way the app does: the Pinia store persisted in sessionStorage.
  await page.addInitScript(state => {
    sessionStorage.setItem('logivilia-store', JSON.stringify(state));
  }, { token, user, isUserLoggedIn: true });

  await page.goto(`/user/${user.id}/einstellungen/daten`);
  await expect(page.getByText('Bitte bestätigen Sie Ihre E-Mail-Adresse')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meine Daten' })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Daten herunterladen (JSON)' }).click();
  const file = await download;
  const exported = JSON.parse(await (await file.createReadStream()).toArray().then(chunks => Buffer.concat(chunks).toString('utf8')));
  expect(exported.account.email).toBe('e2e@example.com');
  expect(exported.account.password).toBeUndefined();

  page.on('dialog', dialog => dialog.accept());
  await page.getByLabel('Passwort zur Bestätigung').fill('e2e-pass1');
  await page.getByRole('button', { name: 'Konto endgültig löschen' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Registrieren' })).toBeVisible();

  const again = await request.post('/api/login', { data: { email: 'e2e@example.com', password: 'e2e-pass1' } });
  expect(again.status()).toBe(403);
});

// User area Phase 6 – Polish: a new player walks through every tab and
// settings section and sees the empty states (desktop and 375 px, no sideways
// scrolling); visitors and guests only reach the public profile, and a
// privacy switch changes what they see (docs/USER_AREA_PLAN.md).
// Changing other settings and pinning an achievement are covered in
// settings.spec.js and achievements.spec.js.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

// Registration is limited to 5 per IP; the specs together register more, so
// each one comes from its own address (the server trusts one proxy).
let ipCounter = 0;
async function register (request, username) {
  const res = await request.post('/api/register', {
    headers: { 'X-Forwarded-For': `10.66.0.${++ipCounter}` },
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

const SECTIONS = [
  ['profil', 'Profil'],
  ['konto', 'Konto & Sicherheit'],
  ['privatsphaere', 'Privatsphäre'],
  ['raetsel', 'Rätsel-Einstellungen'],
  ['benachrichtigungen', 'Benachrichtigungen'],
  ['daten', 'Meine Daten']
];

/** Waits until the tab has loaded (no placeholders left). */
async function loaded (page) {
  await expect(page.locator('.loading-blocks')).toHaveCount(0);
}

async function noSidewaysScroll (page, where) {
  const { scroll, width } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: document.documentElement.clientWidth
  }));
  expect(scroll, `${where} scrolls sideways at ${width} px`).toBeLessThanOrEqual(width);
}

test('owner: every tab and settings section of a new player, desktop and phone', async ({ browser, request }) => {
  const owner = await register(request, 'touruser');
  const context = await browser.newContext();
  await signIn(context, owner);
  const page = await context.newPage();
  page.on('pageerror', err => { throw err; });
  const base = `/user/${owner.user.id}`;

  // Übersicht: nothing to continue, no activity yet.
  await page.goto(base);
  await loaded(page);
  await expect(page.getByText('Du hast gerade kein angefangenes Rätsel. Such dir eins aus:')).toBeVisible();
  await expect(page.getByText('Noch keine Aktivitäten. Löse dein erstes Rätsel!')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ganzen Verlauf ansehen' })).toHaveCount(0);

  // The tabs, through the tab bar.
  const tabs = page.getByRole('navigation', { name: 'Profilbereiche' });
  await tabs.getByRole('link', { name: 'Statistiken' }).click();
  await loaded(page);
  await expect(page.getByText('Du hast noch kein Rätsel gelöst.')).toBeVisible();
  await expect(page.getByText('In diesem Zeitraum hast du noch nichts gelöst.')).toBeVisible();

  await tabs.getByRole('link', { name: 'Erfolge' }).click();
  await loaded(page);
  await expect(page.getByText('0 von 42 erreicht')).toBeVisible();
  await expect(page.getByText('Angeheftet: 0 von 3')).toBeVisible();

  await tabs.getByRole('link', { name: 'Meine Rätsel' }).click();
  await loaded(page);
  await expect(page.getByText(/Du hast noch kein Rätsel erstellt\./)).toBeVisible();
  await expect(page.getByText('Noch keine Kommentare zu deinen Rätseln.')).toBeVisible();

  await tabs.getByRole('link', { name: 'Einstellungen' }).click();
  for (const [slug, title] of SECTIONS) {
    await page.getByRole('navigation', { name: 'Einstellungsbereiche' }).getByRole('link', { name: new RegExp(`^${title}`) }).click();
    await expect(page).toHaveURL(new RegExp(`/einstellungen/${slug}$`));
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
  await page.getByRole('navigation', { name: 'Einstellungsbereiche' }).getByRole('link', { name: /^Benachrichtigungen/ }).click();
  await expect(page.getByText(/Du folgst noch niemandem\./)).toBeVisible();

  // The public preview of an empty profile.
  await page.goto(`${base}?ansicht=oeffentlich`);
  await loaded(page);
  await expect(page.getByText('touruser hat noch keine Rätsel veröffentlicht.')).toBeVisible();
  await expect(page.getByText('Noch nichts gelöst.')).toBeVisible();
  await expect(page.getByText('Noch keine Erfolge in der Vitrine.')).toBeVisible();

  // Phone width: nothing scrolls sideways.
  await page.setViewportSize({ width: 375, height: 812 });
  const paths = ['', '/statistik', '/erfolge', '/raetsel', ...SECTIONS.map(([slug]) => `/einstellungen/${slug}`), '?ansicht=oeffentlich'];
  for (const path of paths) {
    await page.goto(base + path);
    await loaded(page);
    await expect(page.locator('.ua-main')).not.toBeEmpty();
    await noSidewaysScroll(page, base + path);
  }
  await context.close();
});

test('visitors: owner-only tabs lead to the profile; a privacy switch hides Zuletzt gelöst', async ({ browser, request }) => {
  const owner = await register(request, 'privacyowner');
  const visitor = await register(request, 'privacyvisitor');

  const list = await (await request.get('/api/puzzles')).json();
  const items = Array.isArray(list) ? list : list.items;
  const nonogram = items.find(p => p.name === 'E2E Nonogramm');
  const solve = await request.post(`/api/puzzles/${nonogram.id}/solve`, {
    headers: { Authorization: `Bearer ${owner.token}` },
    data: { answer: [[1, 0], [1, 1]], seconds: 42 }
  });
  expect(solve.ok(), await solve.text()).toBeTruthy();
  const base = `/user/${owner.user.id}`;

  // Logged-in visitor: every owner tab ends on the public profile.
  const visitorContext = await browser.newContext();
  await signIn(visitorContext, visitor);
  const page = await visitorContext.newPage();
  page.on('pageerror', err => { throw err; });
  for (const path of ['/statistik', '/erfolge', '/raetsel', `/raetsel/${nonogram.id}`, '/einstellungen/privatsphaere']) {
    await page.goto(base + path);
    await expect(page).toHaveURL(new RegExp(`${base}$`));
  }
  await expect(page.getByRole('heading', { name: 'Rätsel von privacyowner' })).toBeVisible();
  await expect(page.getByTestId('recent-solves').getByRole('link', { name: 'E2E Nonogramm' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Profilbereiche' })).toHaveCount(0);

  // Guest: the same.
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(`${base}/statistik`);
  await expect(guest).toHaveURL(new RegExp(`${base}$`));
  await expect(guest.getByTestId('recent-solves')).toBeVisible();

  // The owner switches "Zuletzt gelöst" off in Privatsphäre …
  const ownerContext = await browser.newContext();
  await signIn(ownerContext, owner);
  const own = await ownerContext.newPage();
  own.on('pageerror', err => { throw err; });
  await own.goto(`${base}/einstellungen/privatsphaere`);
  const recentSwitch = own.getByRole('switch', { name: 'Zuletzt gelöste Rätsel anzeigen' });
  await expect(recentSwitch).toHaveAttribute('aria-checked', 'true');
  await recentSwitch.click();
  await expect(own.getByText('Änderungen gespeichert.')).toBeVisible();
  await expect(recentSwitch).toHaveAttribute('aria-checked', 'false');

  // … and visitors and guests no longer see it.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Rätsel von privacyowner' })).toBeVisible();
  await expect(page.getByTestId('recent-solves')).toHaveCount(0);
  await guest.reload();
  await expect(guest.getByRole('heading', { name: 'Rätsel von privacyowner' })).toBeVisible();
  await expect(guest.getByTestId('recent-solves')).toHaveCount(0);

  await Promise.all([visitorContext.close(), guestContext.close(), ownerContext.close()]);
});

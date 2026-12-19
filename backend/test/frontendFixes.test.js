// Frontend helpers behind fixes from play-testing (December 2026):
// - nonogram: a coloured background shows while playing (engine/colors.js),
//   so a white fill colour is visible;
// - nonogram editor: clue space is reserved and grow-only
//   (engine/clueSpace.js), so the drawing doesn't jump as numbers change;
// - login: all open tabs log in and out together (store/authSync.js);
// - profile settings: leaving with unsaved changes asks first
//   (composables/useUnsavedChanges.js).

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { importFrontend } = require('./helpers/frontend');

let colors, clueSpace, authSync, unsaved;
before(async () => {
  colors = await importFrontend('puzzles/engine/colors.js');
  clueSpace = await importFrontend('puzzles/engine/clueSpace.js');
  authSync = await importFrontend('store/authSync.js');
  unsaved = await importFrontend('composables/useUnsavedChanges.js');
});

// --- Nonogram background ----------------------------------------------------

test('a coloured nonogram background is painted while playing', () => {
  // colors: fill colours, then the background.
  assert.equal(colors.playBackground(['#ffffff', '#000000', '#1e88e5']), '#1e88e5');
  assert.equal(colors.playBackground(['#000000', '#ffffff']), null, 'white keeps the theme colour');
  assert.equal(colors.playBackground(['#000000', '#FFF']), null);
  assert.equal(colors.playBackground(['#000000', 'white']), null);
  assert.equal(colors.playBackground([]), null);
  assert.equal(colors.playBackground(undefined), null);
});

test('isWhite knows the spellings of white', () => {
  for (const c of ['#fff', '#FFFFFF', 'white', ' #ffffff ', '#ffffffff']) assert.ok(colors.isWhite(c), c);
  for (const c of ['#fffffe', '#000', 'black', '', null]) assert.ok(!colors.isWhite(c), String(c));
});

// --- Editor clue space --------------------------------------------------------

test('the clue band fits every one-colour line from the start (capped)', () => {
  assert.equal(clueSpace.minimumSlots(15), 8);
  assert.equal(clueSpace.minimumSlots(5), 3);
  assert.equal(clueSpace.minimumSlots(1), 1);
  assert.equal(clueSpace.minimumSlots(60), clueSpace.CAP);
});

test('the clue band never shrinks while the size stays, and only grows past what fit', () => {
  // A 15-wide grid: 8 slots reserved, drawing 1..8 clues doesn't move it.
  let slots = clueSpace.clueSlots(0, 15, 0, true);
  assert.equal(slots, 8);
  for (const needed of [1, 3, 8, 2, 0]) {
    slots = clueSpace.clueSlots(slots, 15, needed);
    assert.equal(slots, 8, `${needed} clues`);
  }
  // A 40-wide grid can need more: it grows once and stays.
  slots = clueSpace.clueSlots(0, 40, 0, true);
  slots = clueSpace.clueSlots(slots, 40, 11);
  assert.equal(slots, 11);
  slots = clueSpace.clueSlots(slots, 40, 4);
  assert.equal(slots, 11, 'removing numbers keeps the space');
  // A new size starts afresh.
  assert.equal(clueSpace.clueSlots(slots, 10, 2, true), 5);
});

// --- Login in every tab -------------------------------------------------------

function fakeStore (token = null, user = null) {
  const listeners = [];
  const store = {
    token,
    user,
    isUserLoggedIn: Boolean(token),
    logouts: 0,
    changed () { listeners.forEach(cb => cb()); },
    setToken (t) { this.token = t; this.isUserLoggedIn = Boolean(t); this.changed(); },
    setUser (u) { this.user = u; this.changed(); },
    logout () { this.logouts += 1; this.token = null; this.user = null; this.isUserLoggedIn = false; this.changed(); },
    $subscribe (cb) {
      listeners.push(cb);
      return () => listeners.splice(listeners.indexOf(cb), 1);
    }
  };
  return store;
}

// Real BroadcastChannels (node has them): each "tab" gets its own.
const settle = () => new Promise(resolve => setTimeout(resolve, 60));

test('a login in one tab reaches the other open tabs', async () => {
  const a = fakeStore();
  const b = fakeStore();
  const stops = [authSync.startAuthSync(a), authSync.startAuthSync(b)];
  try {
    await settle();
    // Tab A registers (logged in right after) and sets token, then user.
    a.setToken('token-1');
    a.setUser({ id: 7, username: 'neu' });
    await settle();
    assert.equal(b.token, 'token-1');
    assert.deepEqual(b.user, { id: 7, username: 'neu' });
    assert.equal(b.isUserLoggedIn, true);
    // The echo stops: A still has its own user object.
    assert.deepEqual(a.user, { id: 7, username: 'neu' });

    // A changed profile follows.
    b.setUser({ id: 7, username: 'neu', city: 'Bonn' });
    await settle();
    assert.equal(a.user.city, 'Bonn');

    // Logging out in B logs A out.
    b.logout();
    await settle();
    assert.equal(a.token, null);
    assert.equal(a.isUserLoggedIn, false);
    assert.equal(a.logouts, 1);
  } finally {
    stops.forEach(stop => stop());
  }
});

test('a newly opened tab asks the open ones for their login', async () => {
  const open = fakeStore('token-2', { id: 3, username: 'da' });
  const stopOpen = authSync.startAuthSync(open);
  const fresh = fakeStore();
  const stopFresh = authSync.startAuthSync(fresh);
  try {
    await settle();
    assert.equal(fresh.token, 'token-2');
    assert.deepEqual(fresh.user, { id: 3, username: 'da' });
  } finally {
    stopOpen();
    stopFresh();
  }
});

test('without BroadcastChannel nothing breaks', () => {
  const stop = authSync.startAuthSync(fakeStore(), { Channel: undefined });
  assert.equal(typeof stop, 'function');
  stop();
});

// --- Unsaved changes ------------------------------------------------------------

test('leaving asks only with unsaved changes, and follows the answer', () => {
  const asked = [];
  const ask = answer => (message) => { asked.push(message); return answer; };
  assert.equal(unsaved.leaveAllowed(false, ask(false), 'Q'), true);
  assert.deepEqual(asked, [], 'no question without changes');
  assert.equal(unsaved.leaveAllowed(true, ask(false), 'Q'), false);
  assert.equal(unsaved.leaveAllowed(true, ask(true), 'Q'), true);
  assert.deepEqual(asked, ['Q', 'Q']);
});

test('closing the tab with unsaved changes makes the browser ask', () => {
  let dirty = false;
  const handler = unsaved.unloadHandler(() => dirty);
  const event = () => ({ prevented: false, returnValue: undefined, preventDefault () { this.prevented = true; } });
  const clean = event();
  handler(clean);
  assert.equal(clean.prevented, false);
  dirty = true;
  const changed = event();
  handler(changed);
  assert.equal(changed.prevented, true);
  assert.equal(changed.returnValue, '');
});

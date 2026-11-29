// Sets the colour theme before the app's CSS paints, so dark mode does not
// flash white (src/settings/theme.js does the same later and keeps it in
// sync). Without a stored choice the site is light (owner decision
// 2026-11-29, until dark mode is finished). Same-origin file because the CSP blocks inline scripts.
(function () {
  var pref = 'light';
  try { pref = localStorage.getItem('theme') || 'light'; } catch (e) { /* private mode */ }
  var dark = pref === 'dark' || (pref !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
})();

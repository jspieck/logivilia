// Sets the colour theme before the app's CSS paints, so dark mode does not
// flash white (src/settings/theme.js does the same later and keeps it in
// sync). Same-origin file because the CSP blocks inline scripts.
(function () {
  var pref = 'system';
  try { pref = localStorage.getItem('theme') || 'system'; } catch (e) { /* private mode */ }
  var dark = pref === 'dark' || (pref !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
})();

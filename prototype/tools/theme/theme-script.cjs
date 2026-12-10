/** The small classic script that sets the theme before the first paint (no flash of the wrong theme). */
const { PRESETS } = require('./theme-presets.cjs');
const { siteAccent, presetTokens } = require('./theme-css.cjs');

const SCRIPT = `(function () {
  var theme = __THEME__;
  window.NEO_THEME = theme;
  try {
    var read = function (key) { try { return window.localStorage.getItem(key); } catch (error) { return null; } };
    var mode = read('neo-theme');
    if (['light', 'dark', 'auto'].indexOf(mode) < 0) mode = theme.mode;
    var accent = read('neo-accent');
    if (!theme.presets.some(function (preset) { return preset.id === accent; })) accent = 'site';
    var isDark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    root.setAttribute('data-theme-mode', mode);
    root.setAttribute('data-accent', accent);
  } catch (error) { /* keep the CSS default */ }
})();`;

const swatch = (id, label, tokens) => ({ id, label, light: tokens.light['--primary'], dark: tokens.dark['--primary'] });
const setsPrimary = (tokens) => Object.prototype.hasOwnProperty.call(tokens, '--primary');

/** The object the page reads as `window.NEO_THEME`. */
function neoThemeOf(theme) {
  const site = siteAccent(theme);
  return {
    mode: theme.mode,
    accent: 'site',
    siteLabel: site.label,
    isAccentLocked: setsPrimary(theme.tokens) || setsPrimary(theme.darkTokens),
    presets: [swatch('site', site.label, site.tokens), ...PRESETS.map((preset) => swatch(preset.id, preset.label, presetTokens(preset)))],
  };
}

/** @returns the JavaScript text for the inline `<script>` element */
function themeScript(theme) {
  const json = JSON.stringify(neoThemeOf(theme)).replace(/</g, '\\u003c');
  return SCRIPT.replace('__THEME__', () => json);
}

module.exports = { themeScript, neoThemeOf };

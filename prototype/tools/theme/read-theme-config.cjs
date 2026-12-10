/**
 * Reads the optional `site.theme` block of the config: the colours of the site.
 *
 *   "theme": { "mode": "auto", "preset": "azure", "seed": "#0f766e",
 *              "tokens": { "--radius": "10px" }, "darkTokens": { "--paper": "#0d1117" }, "css": "./theme/extra.css" }
 *
 * - mode: "light", "dark" or "auto" (follow the system). Default "auto".
 * - preset: a built-in accent (theme-presets.cjs). Default "azure".
 * - seed: one hex colour. The site accent comes from it and wins over the preset.
 * - tokens: CSS custom properties for light and dark. darkTokens: dark only, wins over tokens.
 * - css: an extra CSS file, relative to the config file. The page inlines it after the tokens.
 * All keys are optional. A wrong value stops with one clear sentence that names the key.
 */
const fs = require('fs');
const { PRESETS, DEFAULT_PRESET } = require('./theme-presets.cjs');

const KNOWN = ['mode', 'preset', 'seed', 'tokens', 'darkTokens', 'css'];
const MODES = ['light', 'dark', 'auto'];
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const FORBIDDEN_IN_VALUE = /[;{}<>]/;

function fail(message) {
  throw new Error(message);
}

function readMode(value) {
  if (value === undefined) return 'auto';
  if (!MODES.includes(value)) fail('site.theme.mode must be "light", "dark" or "auto".');
  return value;
}

function readPreset(value) {
  if (value === undefined) return DEFAULT_PRESET;
  if (!PRESETS.some((preset) => preset.id === value)) fail(`site.theme.preset must be one of: ${PRESETS.map((preset) => preset.id).join(', ')}.`);
  return value;
}

function readSeed(value) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) fail('site.theme.seed must be a hex colour, for example "#0f766e".');
  return value.toLowerCase();
}

function readTokenMap(value, key) {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`site.theme.${key} must be an object, for example { "--radius": "10px" }.`);
  Object.entries(value).filter(([name]) => !name.startsWith('$')).forEach(([name, text]) => {
    if (!/^--[\w-]+$/.test(name)) fail(`site.theme.${key}: "${name}" is not a CSS custom property. Start the name with "--".`);
    if (typeof text !== 'string' || !text.trim() || FORBIDDEN_IN_VALUE.test(text)) fail(`site.theme.${key}: the value of "${name}" must be text without ; { } < or >.`);
  });
  return Object.fromEntries(Object.entries(value).filter(([name]) => !name.startsWith('$')));
}

function readCss(value, resolve) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !value.trim()) fail('site.theme.css must be a file path, for example "./theme/extra.css".');
  const file = resolve(value);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`site.theme.css: no file at ${file}.`);
  return file;
}

/**
 * @param raw the `site.theme` value of the config
 * @param resolve turns a config path into an absolute path
 * @returns {{ mode: string, preset: string, seed: string | null, tokens: Record<string, string>, darkTokens: Record<string, string>, css: string | null }}
 */
function readThemeConfig(raw, resolve) {
  if (raw === undefined) raw = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('site.theme must be an object.');
  Object.keys(raw).filter((key) => !key.startsWith('$')).forEach((key) => {
    if (!KNOWN.includes(key)) fail(`site.theme has an unknown key "${key}". Use mode, preset, seed, tokens, darkTokens or css.`);
  });
  return {
    mode: readMode(raw.mode),
    preset: readPreset(raw.preset),
    seed: readSeed(raw.seed),
    tokens: readTokenMap(raw.tokens, 'tokens'),
    darkTokens: readTokenMap(raw.darkTokens, 'darkTokens'),
    css: readCss(raw.css, resolve),
  };
}

module.exports = { readThemeConfig };

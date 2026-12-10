/** The CSS of the theme: one rule per accent and per mode, then the config tokens, then the extra file. */
const fs = require('fs');
const { PRESETS } = require('./theme-presets.cjs');
const { seedTokens } = require('./seed-tokens.cjs');

/** The light and dark token maps of a preset: its own maps, else made from its seed. */
function presetTokens(preset) {
  return preset.light && preset.dark ? { light: preset.light, dark: preset.dark } : seedTokens(preset.seed);
}

/** The accent of the site: made from the seed when there is one, else the preset of the config. */
function siteAccent(theme) {
  if (theme.seed) return { label: 'Library', tokens: seedTokens(theme.seed) };
  const preset = PRESETS.find((candidate) => candidate.id === theme.preset);
  return { label: preset.label, tokens: presetTokens(preset) };
}

const declarations = (tokens) => Object.entries(tokens).map(([name, value]) => `${name}:${value}`).join(';');
const rule = (selector, tokens) => (Object.keys(tokens).length ? `${selector}{${declarations(tokens)}}` : '');

function accentRules(id, tokens) {
  return [rule(`:root[data-accent="${id}"]`, tokens.light), rule(`:root[data-accent="${id}"][data-theme="dark"]`, tokens.dark)];
}

/** `</` cannot end the style element early. */
const safeCss = (text) => text.replace(/<\//g, '<\\/');

/** @returns the CSS text for the `<style id="neo-theme">` element */
function themeCss(theme) {
  const rules = [
    ...PRESETS.flatMap((preset) => accentRules(preset.id, presetTokens(preset))),
    ...accentRules('site', siteAccent(theme).tokens),
    rule(':root:root:root', theme.tokens),
    rule(':root:root:root[data-theme="dark"]', theme.darkTokens),
  ];
  const extra = theme.css ? fs.readFileSync(theme.css, 'utf8').trim() : '';
  return safeCss([...rules.filter(Boolean), extra].filter(Boolean).join('\n'));
}

module.exports = { themeCss, siteAccent, presetTokens };

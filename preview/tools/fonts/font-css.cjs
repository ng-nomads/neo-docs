/**
 * Splits a font stylesheet into its @font-face rules and the other rules.
 * Each face gives its family, its FontFace descriptors (style, weight, stretch, unicodeRange,
 * featureSettings, display) and the URL of the best source (WOFF2 first).
 * The other rules (for example the `.material-symbols-outlined` class of an icon font) stay CSS.
 */
const DESCRIPTORS = {
  'font-style': 'style',
  'font-weight': 'weight',
  'font-stretch': 'stretch',
  'unicode-range': 'unicodeRange',
  'font-feature-settings': 'featureSettings',
  'font-display': 'display',
};

const unquote = (text) => text.trim().replace(/^(['"])(.*)\1$/, '$2');

/** `prop: value;` pairs of a rule body. A `;` inside url(...) or quotes does not split. */
function declarationsOf(body) {
  const list = body.match(/(?:[^;"'(]|"[^"]*"|'[^']*'|\([^)]*\))+/g) || [];
  return list.map((item) => item.split(/:(.*)/s)).filter((pair) => pair.length > 1).map(([name, value]) => [name.trim().toLowerCase(), value.trim()]);
}

/** The url of the best source in a `src` list: woff2, then woff, then the first one. */
function bestSource(src) {
  const sources = [...src.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)\s*(?:format\(\s*['"]?([\w-]+)['"]?\s*\))?/g)].map((match) => ({ url: match[2], format: match[3] || '' }));
  const ranked = ['woff2', 'woff'].map((format) => sources.find((source) => source.format === format || source.url.endsWith(`.${format}`)));
  return (ranked.find(Boolean) || sources[0] || {}).url || null;
}

function faceOf(body) {
  const face = { family: '', url: null, descriptors: {} };
  for (const [name, value] of declarationsOf(body)) {
    if (name === 'font-family') face.family = unquote(value);
    else if (name === 'src') face.url = bestSource(value);
    else if (DESCRIPTORS[name]) face.descriptors[DESCRIPTORS[name]] = value;
  }
  return face;
}

function splitFontCss(text) {
  const css = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((match) => faceOf(match[1])).filter((face) => face.family && face.url);
  const rules = css.replace(/@font-face\s*{[^}]*}/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return { faces, rules };
}

module.exports = { splitFontCss };

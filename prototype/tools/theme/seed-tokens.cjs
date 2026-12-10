/**
 * Makes the accent tokens of one seed colour. The seed keeps its hue.
 * The lightness changes in small steps until the WCAG contrast rules hold for the shell surfaces.
 */
const { hexToRgb, hexToOklch, oklchToHex, contrastRatio } = require('./color-space.cjs');

const MINIMUM_CONTRAST = 4.5;
const STEP = 0.005;
const SURFACES = {
  light: { primary: ['#ffffff', '#f6f8fb'], code: '#f3f5f9' },
  dark: { primary: ['#181b20', '#101317'], code: '#14171b' },
};

const colorOf = (lightness, chroma, hue) => oklchToHex({ lightness, chroma, hue });
const meetsContrast = (hex, backgrounds) => backgrounds.every((background) => contrastRatio(hex, background) >= MINIMUM_CONTRAST);

/** Moves the lightness by `direction` steps until `hex` meets the contrast rule. */
function tuneLightness(start, direction, chroma, hue, backgrounds) {
  let lightness = start;
  while (lightness > 0.05 && lightness < 0.98 && !meetsContrast(colorOf(lightness, chroma, hue), backgrounds)) lightness += direction * STEP;
  return lightness;
}

function alphaOf(hex, alpha) {
  const [red, green, blue] = hexToRgb(hex);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function lightTokens({ lightness, chroma, hue }) {
  const surfaces = SURFACES.light;
  const base = tuneLightness(Math.max(0.3, Math.min(0.58, lightness)), -1, chroma, hue, surfaces.primary);
  const primary = colorOf(base, chroma, hue);
  const keyword = tuneLightness(Math.max(0.2, base - 0.08), -1, chroma, hue, [surfaces.code]);
  return {
    '--primary': primary,
    '--primary-hover': colorOf(Math.max(0.15, base - 0.06), chroma, hue),
    '--on-primary': '#ffffff',
    '--primary-weak': alphaOf(primary, 0.08),
    '--primary-weak-2': alphaOf(primary, 0.14),
    '--tok-key': colorOf(keyword, chroma, hue),
  };
}

function darkTokens({ chroma, hue }) {
  const surfaces = SURFACES.dark;
  const softChroma = Math.min(chroma, 0.12);
  const base = tuneLightness(0.8, 1, softChroma, hue, [...surfaces.primary, surfaces.code]);
  const primary = colorOf(base, softChroma, hue);
  const onLightness = tuneLightness(0.3, -1, Math.min(softChroma, 0.08), hue, [primary]);
  return {
    '--primary': primary,
    '--primary-hover': colorOf(Math.min(0.97, base + 0.05), Math.min(softChroma, 0.1), hue),
    '--on-primary': colorOf(onLightness, Math.min(softChroma, 0.08), hue),
    '--primary-weak': alphaOf(primary, 0.1),
    '--primary-weak-2': alphaOf(primary, 0.18),
    '--tok-key': primary,
  };
}

/** @returns {{ light: Record<string, string>, dark: Record<string, string> }} */
function seedTokens(seedHex) {
  const seed = hexToOklch(seedHex);
  const light = { ...seed, chroma: Math.min(seed.chroma, 0.2) };
  return { light: lightTokens(light), dark: darkTokens(seed) };
}

module.exports = { seedTokens, MINIMUM_CONTRAST, SURFACES };

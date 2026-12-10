// @ts-check
/*
 * The colours of the diagrams come from the theme tokens of the page (css/shell/tokens.css and the
 * accent of the theme menu), so a diagram looks like the rest of the site in light and dark.
 * Mermaid computes shades from its colours and reads only hex, rgb and hsl. A token can be any CSS
 * colour (oklch from a seed, rgba for the weak accent), so each token is painted on a 1 px canvas
 * over the surface colour and read back as an opaque hex value.
 */

/** Mermaid variable -> the token it takes. */
const TOKEN_OF = {
  background: '--surface',
  primaryColor: '--surface-2',
  primaryTextColor: '--ink',
  primaryBorderColor: '--primary',
  secondaryColor: '--primary-weak-2',
  secondaryTextColor: '--ink',
  secondaryBorderColor: '--line-2',
  tertiaryColor: '--surface-3',
  tertiaryTextColor: '--ink',
  tertiaryBorderColor: '--line-2',
  mainBkg: '--surface-2',
  nodeBorder: '--primary',
  nodeTextColor: '--ink',
  lineColor: '--ink-3',
  textColor: '--ink-2',
  titleColor: '--ink',
  edgeLabelBackground: '--surface',
  clusterBkg: '--paper',
  clusterBorder: '--line-2',
  actorBkg: '--surface-2',
  actorBorder: '--primary',
  actorTextColor: '--ink',
  actorLineColor: '--line-2',
  signalColor: '--ink-2',
  signalTextColor: '--ink',
  labelBoxBkgColor: '--surface-2',
  labelBoxBorderColor: '--line-2',
  labelTextColor: '--ink',
  loopTextColor: '--ink-2',
  noteBkgColor: '--surface-3',
  noteBorderColor: '--line-2',
  noteTextColor: '--ink-2',
  activationBkgColor: '--primary-weak-2',
  activationBorderColor: '--primary',
  sequenceNumberColor: '--on-primary',
  errorBkgColor: '--surface-3',
  errorTextColor: '--error',
};

/** The text font of the site (Roboto), so labels match the page. */
const FONT_FAMILY = 'Roboto, system-ui, sans-serif';

/**
 * Paints a CSS colour over a base colour and reads the pixel: an opaque `#rrggbb`.
 *
 * @param {CanvasRenderingContext2D} context
 * @param {string} color
 * @param {string} base
 * @returns {string}
 */
function toHex(context, color, base) {
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = base;
  context.fillRect(0, 0, 1, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The mermaid config for the theme of the page now.
 *
 * @returns {{ theme: string, darkMode: boolean, fontFamily: string, themeVariables: Record<string, string | boolean> }}
 */
export function diagramTheme() {
  const styles = getComputedStyle(document.documentElement);
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
  const surface = styles.getPropertyValue('--surface').trim() || '#ffffff';
  const base = toHex(context, surface, '#ffffff');
  /** @type {Record<string, string | boolean>} */
  const themeVariables = { fontFamily: FONT_FAMILY, fontSize: '14px' };
  Object.entries(TOKEN_OF).forEach(([name, token]) => {
    const value = styles.getPropertyValue(token).trim();
    if (value) themeVariables[name] = toHex(context, value, base);
  });
  const darkMode = document.documentElement.dataset.theme === 'dark';
  themeVariables.darkMode = darkMode;
  return { theme: 'base', darkMode, fontFamily: FONT_FAMILY, themeVariables };
}

/**
 * A key of the theme now: the diagrams draw again when it changes.
 *
 * @returns {string}
 */
export function themeKey() {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  return [root.dataset.theme, root.dataset.accent, styles.getPropertyValue('--primary').trim(), styles.getPropertyValue('--surface').trim()].join('|');
}

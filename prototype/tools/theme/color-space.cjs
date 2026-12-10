/** Colour maths: hex, sRGB, OKLab and OKLCH, the sRGB gamut, WCAG 2 luminance and contrast. */

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** "#rgb" or "#rrggbb" as [red, green, blue], each 0..255. */
function hexToRgb(hex) {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  return [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16));
}

function rgbToHex(channels) {
  return `#${channels.map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
}

const toLinear = (channel) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const fromLinear = (value) => 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);

/** The colour as { lightness 0..1, chroma, hue in degrees }. */
function hexToOklch(hex) {
  const [red, green, blue] = hexToRgb(hex).map(toLinear);
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const lightness = 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short;
  const axisA = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const axisB = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  const chroma = Math.hypot(axisA, axisB);
  const hue = chroma < 1e-4 ? 0 : ((Math.atan2(axisB, axisA) * 180) / Math.PI + 360) % 360;
  return { lightness, chroma, hue };
}

/** Linear sRGB channels (maybe outside 0..1) of an OKLCH colour. */
function oklchToLinear({ lightness, chroma, hue }) {
  const radians = (hue * Math.PI) / 180;
  const axisA = chroma * Math.cos(radians);
  const axisB = chroma * Math.sin(radians);
  const long = (lightness + 0.3963377774 * axisA + 0.2158037573 * axisB) ** 3;
  const medium = (lightness - 0.1055613458 * axisA - 0.0638541728 * axisB) ** 3;
  const short = (lightness - 0.0894841775 * axisA - 1.291485548 * axisB) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

const isInGamut = (channels) => channels.every((channel) => channel >= -0.0005 && channel <= 1.0005);

/** The hex colour of an OKLCH colour. It reduces the chroma until the colour is inside sRGB. */
function oklchToHex(color) {
  let chroma = color.chroma;
  let channels = oklchToLinear({ ...color, chroma });
  while (!isInGamut(channels) && chroma > 0) {
    chroma = Math.max(0, chroma - 0.002);
    channels = oklchToLinear({ ...color, chroma });
  }
  return rgbToHex(channels.map((channel) => fromLinear(clamp(channel, 0, 1))));
}

/** WCAG 2 relative luminance, 0..1. */
function relativeLuminance(hex) {
  const [red, green, blue] = hexToRgb(hex).map(toLinear);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG 2 contrast ratio, 1..21. */
function contrastRatio(firstHex, secondHex) {
  const [light, dark] = [relativeLuminance(firstHex), relativeLuminance(secondHex)].sort((one, two) => two - one);
  return (light + 0.05) / (dark + 0.05);
}

module.exports = { hexToRgb, rgbToHex, hexToOklch, oklchToHex, relativeLuminance, contrastRatio };

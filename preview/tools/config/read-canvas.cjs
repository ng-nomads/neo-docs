/** `preview.canvas` of the neo-docs config: the colour and the opacity behind the component. */

/** `preview.canvas`: { "color": "#fff", "opacity": 1 }. A wrong value stops the build with a clear line. */
function readCanvas(raw = {}) {
  const color = raw.color ?? '#fff';
  const opacity = raw.opacity ?? 1;
  if (typeof color !== 'string' || /[;{}<>]/.test(color)) throw new Error('preview.canvas.color must be one CSS colour, for example "#fff".');
  if (typeof opacity !== 'number' || opacity < 0 || opacity > 1) throw new Error('preview.canvas.opacity must be a number from 0 to 1.');
  return { color, opacity };
}

module.exports = { readCanvas };

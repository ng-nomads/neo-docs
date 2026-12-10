/**
 * What the parity suite records at each step: the position of the component in the page, the
 * computed colours of its key parts and a screenshot. Also the pixel difference of two shots.
 */

/** Page-coordinate box of the component host (Playwright gives frame elements in page px). */
async function boxOf(host) {
  const box = await host.boundingBox();
  return box && { x: Math.round(box.x * 2) / 2, y: Math.round(box.y * 2) / 2, width: Math.round(box.width), height: Math.round(box.height) };
}

/**
 * The painted box of the component: the host and every visible element inside it, in page px.
 * An inline host (acme-button in Storybook) has a 19 px line box around a 40 px button, and a flex
 * item host (in the preview) has the full box, so the host box alone is not comparable.
 */
async function paintedBox(host) {
  const page = await host.boundingBox();
  const inner = await host.evaluate((element) => {
    // Ripples follow the pointer, and a stretched host paints nothing: both stay out of the box.
    const parts = [...element.querySelectorAll('*')].filter((node) => !/ripple-element/.test(node.className?.baseVal ?? node.className));
    const rects = (parts.length ? parts : [element]).map((node) => node.getBoundingClientRect()).filter((rect) => rect.width > 0 && rect.height > 0);
    const own = element.getBoundingClientRect();
    return {
      dx: own.left, dy: own.top,
      left: Math.min(...rects.map((rect) => rect.left)), top: Math.min(...rects.map((rect) => rect.top)),
      right: Math.max(...rects.map((rect) => rect.right)), bottom: Math.max(...rects.map((rect) => rect.bottom)),
    };
  });
  const x = page.x - inner.dx, y = page.y - inner.dy;
  return { x: x + inner.left, y: y + inner.top, width: inner.right - inner.left, height: inner.bottom - inner.top };
}

/**
 * A page shot of the painted box, on whole pixels. An element shot of a box at y = 523.5
 * would be one row taller than the same box at y = 8 in Storybook.
 */
async function shotOf(page, host) {
  const box = await paintedBox(host);
  const clip = { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
  return page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
}

/** Computed styles of the parts: [label, 'selector' or 'selector::before', [props]]. Missing part: '-'. */
async function coloursOf(context, hostSelector, parts) {
  return context.evaluate(({ hostSelector: selector, parts: list }) => {
    const host = document.querySelector(selector);
    const result = {};
    for (const [label, query, props] of list) {
      const [css, pseudo] = query.split('::');
      const element = host && host.querySelector(css);
      for (const prop of props) {
        result[`${label} ${prop}`] = element ? getComputedStyle(element, pseudo ? `::${pseudo}` : null)[prop] : '-';
      }
    }
    return result;
  }, { hostSelector, parts });
}

/** The keys whose values differ between two colour maps. */
function colourDiffs(left, right) {
  return Object.keys(left).filter((key) => left[key] !== right[key]).map((key) => `${key}: storybook ${left[key]} / neo-docs ${right[key]}`);
}

/** A page that compares two PNG buffers. Kept open for the whole run. */
async function openPixelDiff(browser) {
  const page = await browser.newPage();
  return async function pixelDiff(left, right) {
    return page.evaluate(async ({ a, b }) => {
      const load = async (data) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); return image; };
      const [first, second] = await Promise.all([load(a), load(b)]);
      const size = `${first.naturalWidth}x${first.naturalHeight} vs ${second.naturalWidth}x${second.naturalHeight}`;
      const width = Math.min(first.naturalWidth, second.naturalWidth);
      const height = Math.min(first.naturalHeight, second.naturalHeight);
      const read = (image) => { const canvas = new OffscreenCanvas(width, height); const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); return context.getImageData(0, 0, width, height).data; };
      const [pa, pb] = [read(first), read(second)];
      let differ = 0;
      for (let i = 0; i < pa.length; i += 4) if (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]) > 48) differ++;
      const isSameSize = first.naturalWidth === second.naturalWidth && first.naturalHeight === second.naturalHeight;
      return { share: (100 * differ) / Math.max(1, width * height), size, isSameSize };
    }, { a: left.toString('base64'), b: right.toString('base64') });
  };
}

module.exports = { boxOf, shotOf, coloursOf, colourDiffs, openPixelDiff };

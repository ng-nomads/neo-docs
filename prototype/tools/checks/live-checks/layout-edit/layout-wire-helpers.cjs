/** Layout editor check helpers: read the wire of the test note and drag its handles. */
const probe = require('./layout-probe.cjs');

const KEY = 'say-what-it-does';
const grip = (kind) => `.wire-grips [data-grip-key="${KEY}"] [data-grip="${kind}"]`;

/** The wire of KEY on the last drawing, in stage px, plus the stage origin and scale on the page. */
const wireOf = (page) => page.evaluate((key) => {
  const stage = document.querySelector('.present-canvas .stage') || document.querySelector('.stage');
  const box = stage.getBoundingClientRect();
  return { ...window.neoDocsDev.wireGeometryOf(stage)[key], left: box.left, top: box.top, scale: box.width / stage.offsetWidth };
}, KEY);
const draftWire = async (page) => (JSON.parse(await probe.draftOffsets(page)) || {})[KEY]?.wire || null;
const lineOf = (page) => page.evaluate((key) => {
  const index = [...document.querySelectorAll('.stage .note')].findIndex((note) => note.dataset.noteKey === key);
  return document.querySelector(`.stage [data-wire="${index}"] .line`).getAttribute('d');
}, KEY);

/** Drags a handle to a page point; returns the wire path seen half way. */
async function dragGrip(page, kind, toX, toY) {
  const box = await page.locator(grip(kind)).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move((x + toX) / 2, (y + toY) / 2, { steps: 5 });
  await page.waitForTimeout(60);
  const during = await lineOf(page);
  await page.mouse.move(toX, toY, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(120);
  return during;
}

/** Drags the tip to a point 30 px under the bottom edge of the part, a quarter along it. */
async function dragTipUnder(page) {
  const wire = await wireOf(page);
  const x = wire.left + (wire.part.x + wire.part.width * 0.25) * wire.scale;
  const y = wire.top + (wire.part.y + wire.part.height + 30) * wire.scale;
  return dragGrip(page, 'tip', x, y);
}

const isQuarterUnder = (tip) => !!tip && tip.edge === 'bottom' && Math.abs(tip.at - 0.25) <= 0.03;

module.exports = { KEY, grip, wireOf, draftWire, lineOf, dragGrip, dragTipUnder, isQuarterUnder };

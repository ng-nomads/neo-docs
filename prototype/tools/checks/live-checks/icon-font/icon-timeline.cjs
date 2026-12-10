/**
 * Reads the probe records (frame-probe.cjs) of the shell and of every preview frame that was made
 * after the navigation, waits until each icon shows its glyph (or the time is up), and gives one
 * row per frame. Times are milliseconds from the navigation.
 */
const WAIT_MS = 15000;

const kindOf = (url) => (url.match(/[?&](entry|variants|example)=([^&]+)/) || []).slice(1).join('=') || url;

async function readFrame(frame) {
  const element = await frame.frameElement().catch(() => null);
  if (!element) return null;
  const id = await element.evaluate((node) => (node.__probe ? node.__probe.id : -1)).catch(() => -1);
  const probe = await frame.evaluate(() => window.__iconProbe || null).catch(() => null);
  return probe && { frame, id, probe };
}

async function readFrames(page, navigationAt) {
  const shell = await page.evaluate(() => window.__frameProbe || []);
  const previews = page.frames().filter((frame) => /\/preview\/index\.html/.test(frame.url()));
  const frames = (await Promise.all(previews.map(readFrame))).filter(Boolean);
  return frames
    .map((item) => ({ ...item, record: shell[item.id] }))
    .filter((item) => item.record && item.record.insertedAt >= navigationAt - 1);
}

/** Every frame is shown, and every frame with an icon shows its glyph. */
const isSettled = (items) => items.length > 0 && items.every(({ probe, record }) => record.shownAt && (!probe.iconAt || probe.glyphAt));

function rowOf({ frame, probe, record }, navigationAt, requests) {
  const shownAt = record.shownAt || Infinity;
  const glyphAt = probe.glyphAt || Infinity;
  const ligatureFrom = Math.max(shownAt, probe.iconAt || Infinity);
  return {
    kind: kindOf(frame.url()),
    text: probe.text,
    iconAt: probe.iconAt,
    shownMs: shownAt - navigationAt,
    glyphMs: glyphAt - navigationAt,
    isShown: Number.isFinite(shownAt),
    glyphAfterShownMs: Number.isFinite(shownAt) ? Math.max(0, glyphAt - shownAt) : Infinity,
    ligatureMs: Math.max(0, glyphAt - ligatureFrom),
    fontRequests: requests.filter((request) => request.frame === frame).length,
  };
}

async function readTimeline(page, navigationAt, requests) {
  const end = Date.now() + WAIT_MS;
  let items = await readFrames(page, navigationAt);
  while (!isSettled(items) && Date.now() < end) {
    await page.waitForTimeout(100);
    items = await readFrames(page, navigationAt);
  }
  return items.map((item) => rowOf(item, navigationAt, requests));
}

const ms = (value) => (Number.isFinite(value) ? `${Math.round(value)}` : 'never');

function printTimeline(label, rows, requests) {
  const shellRequests = requests.filter((request) => request.frame.parentFrame() === null);
  const shellBytes = shellRequests.reduce((sum, request) => sum + request.bytes, 0);
  console.log(`\n${label}: font requests so far: shell ${shellRequests.length} (${(shellBytes / 1048576).toFixed(2)} MB), frames ${requests.length - shellRequests.length}`);
  console.log('  frame                                     font req  shown ms  glyph ms  glyph-shown  ligature ms');
  for (const row of rows) {
    const cells = [row.kind.slice(0, 40).padEnd(42), String(row.fontRequests).padEnd(10), ms(row.shownMs).padEnd(10), (row.iconAt ? ms(row.glyphMs) : 'no icon').padEnd(10), (row.iconAt ? ms(row.glyphAfterShownMs) : '-').padEnd(13), row.iconAt ? ms(row.ligatureMs) : '-'];
    console.log(`  ${cells.join('')}`);
  }
}

module.exports = { readTimeline, printTimeline };

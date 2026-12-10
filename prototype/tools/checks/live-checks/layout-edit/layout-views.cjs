/**
 * Layout editor check, part 2: the saved layout in the other views (playground, presentation,
 * a narrow stacked stage), and the save endpoint refusing foreign or wrong requests.
 */
const { openStage } = require('./layout-probe.cjs');
const { PREFIX } = require('../library-names.cjs');

/** The translate of a note as the browser applies it, for example "80px 64px" or "none". */
const noteTranslate = (page, key) => page.evaluate((name) => {
  const note = document.querySelector(`.stage .note[data-note-key="${name}"]`);
  return note ? getComputedStyle(note).translate : 'missing';
}, key);

async function checkSavedViews(page, report, saved) {
  const overview = await noteTranslate(page, 'say-what-it-does');
  await openStage(page, 'playground');
  report.check('the playground shows the saved offset', (await noteTranslate(page, 'say-what-it-does')) === overview && overview !== 'none', overview);
  await page.goto(page.url().replace('/playground', '/present'));
  await page.waitForSelector('.present-canvas .stage .note', { timeout: 15000 });
  await page.waitForTimeout(600);
  report.check('the presentation shows the saved offset', (await noteTranslate(page, 'say-what-it-does')) === overview);
  await page.keyboard.press('e');
  const isPresentEditing = await page.evaluate(() => !!document.querySelector('.stage.is-editing') || !!document.querySelector('.present-canvas [data-act="edit-layout"]'));
  report.check('the presentation has no edit mode', !isPresentEditing);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 520, height: 900 });
  await openStage(page);
  const isButtonShown = await page.evaluate(() => { const button = document.querySelector('.stage [data-act="edit-layout"]'); return !!button && button.offsetParent !== null; });
  report.check('a narrow stacked stage ignores the offsets and hides Edit layout', (await noteTranslate(page, 'say-what-it-does')) === 'none' && !isButtonShown);
  await page.setViewportSize({ width: 1400, height: 900 });
  return saved;
}

async function post(base, headers, body) {
  const response = await fetch(new URL('__neo-docs/layout', base), { method: 'POST', headers, body });
  return response.status;
}

async function checkEndpoint(report, base) {
  const origin = new URL(base).origin;
  const json = { 'Content-Type': 'application/json' };
  const good = JSON.stringify({ id: `${PREFIX}-button`, notes: {} });
  report.check('the endpoint refuses a foreign Origin', (await post(base, { ...json, Origin: 'http://evil.example' }, good)) === 403);
  report.check('the endpoint refuses a request with no Origin', (await post(base, json, good)) === 403);
  const wrong = JSON.stringify({ id: `${PREFIX}-button`, notes: { 'say-what-it-does': { dx: 1.5, dy: 0 } } });
  report.check('the endpoint refuses a wrong shape', (await post(base, { ...json, Origin: origin }, wrong)) === 400);
  report.check('the endpoint refuses a large body', (await post(base, { ...json, Origin: origin }, 'x'.repeat(20000))) === 413);
}

module.exports = { checkSavedViews, checkEndpoint };

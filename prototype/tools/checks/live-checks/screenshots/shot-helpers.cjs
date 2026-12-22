/**
 * Helpers for the screenshot runner: viewport sizes, stage input, centring and clip area.
 */
const SIZES = { 1440: [1440, 900], 1280: [1280, 800], 1920: [1920, 1080], 390: [390, 844], '1280x720': [1280, 720] };

/** The stage input: inside the live preview iframe, or in the mock when the preview did not load. */
const inStage = async (page, mockSelector, liveSelector) => ((await page.locator('[data-mock]').count())
  ? page.locator(`[data-mock] ${mockSelector}`) : page.frameLocator('[data-live-frame]').locator(liveSelector));
const stageInput = (page) => inStage(page, 'input', 'input[matInput]');
const typeInStage = async (page, text) => {
  const input = await stageInput(page);
  await input.click();
  await input.fill(text);
};

const centreStage = (p) => p.evaluate(() => document.querySelector('.stage').scrollIntoView({ block: 'center', behavior: 'instant' }));

/** The page area around `options.clip` (plus `options.pad` px), or the whole viewport. */
async function clipOf(page, options) {
  if (!options.clip) return undefined;
  const box = await page.locator(options.clip).first().boundingBox();
  const pad = options.pad || 0;
  return { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad / 2), width: box.width + 2 * pad, height: box.height + pad };
}

module.exports = { SIZES, inStage, typeInStage, centreStage, clipOf };

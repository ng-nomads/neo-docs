#!/usr/bin/env node
/**
 * Interaction parity between the library Storybook and the neo-docs stage. For each case in
 * parity-cases.cjs it drives the same steps (rest, hover, focus, press, click into edit, type,
 * blur) in both, and checks per case:
 * - the component does not move in neo-docs (top-left in the page is the same at each step);
 * - its size and its pixels match Storybook at each step (shell overlays hidden for the shot);
 * - the computed colours of the key parts match Storybook at each step;
 * - the shell overlays (wires, layers) paint nothing over the component;
 * - the preview does not create the component again during the steps;
 * - no console errors in neo-docs.
 * Shots go to .cache/live-checks/parity/<case>/. Needs the prototype on BASE and Storybook.
 * Usage: node prototype/tools/checks/live-checks/parity/run-parity.cjs [case name filter]
 */
const fs = require('fs');
const path = require('path');
const { chromium, OUT, makeReport } = require('../live-browser.cjs');
const { CASES } = require('./parity-cases.cjs');
const { boxOf, shotOf, coloursOf, colourDiffs, openPixelDiff } = require('./parity-probe.cjs');
const { openStorybook, openNeoDocs, matchWidth, setOverlays, renderCount, runStep } = require('./parity-pages.cjs');

const MAX_PIXEL_SHARE = 1;
const MAX_OVERLAY_SHARE = 0.05;
const report = makeReport();
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** One step in both places. Returns what was seen. */
async function recordStep(storybook, neoDocs, testCase, step, folder) {
  await runStep(storybook.page, storybook.context, testCase.entry, step);
  await runStep(neoDocs.page, neoDocs.context, testCase.entry, step);
  const seen = {
    name: step[0],
    storybookBox: await boxOf(storybook.host),
    neoDocsBox: await boxOf(neoDocs.host),
    colours: colourDiffs(await coloursOf(storybook.context, testCase.entry, testCase.colours), await coloursOf(neoDocs.context, testCase.entry, testCase.colours)),
    storybookShot: await shotOf(storybook.page, storybook.host),
    withOverlays: await shotOf(neoDocs.page, neoDocs.host),
  };
  await setOverlays(neoDocs, false);
  seen.neoDocsShot = await shotOf(neoDocs.page, neoDocs.host);
  await setOverlays(neoDocs, true);
  const prefix = path.join(folder, slug(step[0]));
  fs.writeFileSync(`${prefix}-storybook.png`, seen.storybookShot);
  fs.writeFileSync(`${prefix}-neo-docs.png`, seen.neoDocsShot);
  fs.writeFileSync(`${prefix}-neo-docs-with-overlays.png`, seen.withOverlays);
  return seen;
}

const moved = (box, start) => !box || Math.abs(box.x - start.x) > 0.5 || Math.abs(box.y - start.y) > 0.5;

async function judge(testCase, steps, pixelDiff, renders, errors) {
  const name = testCase.name;
  const start = steps[0].neoDocsBox;
  const movedSteps = steps.filter((step) => moved(step.neoDocsBox, start)).map((step) => `${step.name} at ${step.neoDocsBox?.x},${step.neoDocsBox?.y}`);
  report.check(`${name}: does not move in neo-docs`, !movedSteps.length, movedSteps.join('; ') || `top-left ${start.x},${start.y}`);
  const pixels = [], overlays = [];
  for (const step of steps) {
    const diff = await pixelDiff(step.storybookShot, step.neoDocsShot);
    if (!diff.isSameSize || diff.share > MAX_PIXEL_SHARE) pixels.push(`${step.name}: ${diff.size}, ${diff.share.toFixed(2)}%`);
    const overlay = await pixelDiff(step.neoDocsShot, step.withOverlays);
    if (overlay.share > MAX_OVERLAY_SHARE) overlays.push(`${step.name}: ${overlay.share.toFixed(2)}%`);
  }
  report.check(`${name}: size and pixels match Storybook`, !pixels.length, pixels.join('; '));
  const colours = steps.flatMap((step) => step.colours.map((line) => `${step.name}: ${line}`));
  report.check(`${name}: colours of key parts match Storybook`, !colours.length, colours.slice(0, 4).join('; '));
  report.check(`${name}: shell overlays paint nothing over the component`, !overlays.length, overlays.join('; '));
  report.check(`${name}: component not created again`, renders.after === renders.before, `renders ${renders.before} -> ${renders.after}`);
  report.check(`${name}: no console errors in neo-docs`, !errors.length, errors.slice(0, 2).join(' | '));
}

async function runCase(browser, testCase, pixelDiff) {
  const folder = path.join(OUT, 'parity', slug(testCase.name));
  fs.mkdirSync(folder, { recursive: true });
  const storybook = await openStorybook(browser, testCase);
  const neoDocs = await openNeoDocs(browser, testCase, storybook.args);
  await matchWidth(storybook, (await neoDocs.host.boundingBox()).width);
  const before = await renderCount(neoDocs);
  const steps = [];
  for (const step of testCase.steps) steps.push(await recordStep(storybook, neoDocs, testCase, step, folder));
  const renders = { before, after: await renderCount(neoDocs) };
  if (storybook.errors.length) console.log(`info  ${testCase.name}: Storybook page errors: ${storybook.errors.slice(0, 2).join(' | ')}`);
  await judge(testCase, steps, pixelDiff, renders, neoDocs.errors);
  await storybook.page.close();
  await neoDocs.page.close();
}

(async () => {
  const filter = process.argv[2] || '';
  const browser = await chromium.launch();
  const pixelDiff = await openPixelDiff(browser);
  for (const testCase of CASES.filter((candidate) => candidate.name.includes(filter))) {
    try {
      await runCase(browser, testCase, pixelDiff);
    } catch (error) {
      report.check(`${testCase.name}: case ran`, false, error.message.split('\n')[0]);
    }
  }
  await browser.close();
  report.done();
})();

#!/usr/bin/env node
/**
 * Renders acme-text-input with the args of the library's Storybook Playground story in two places:
 * the library Storybook (read only, http://localhost:6006) and the neo-docs live preview in a
 * sandboxed iframe. Three views: WRITE_ONLY, READ_WRITE read view, READ_WRITE edit view (after a
 * click on the read view). Saves each pair side by side with a pixel difference, as
 * shots/real-vs-storybook[-<view>].png, and prints the share of pixels that differ per view.
 * Exit code 1 when a view differs by more than MAX_SHARE percent.
 * Usage: node prototype/tools/checks/live-checks/screenshots/compare-storybook.cjs   (STORYBOOK=<url> to change the address)
 */
const path = require('path');
const { chromium, BASE, SHOTS } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');

const STORYBOOK = process.env.STORYBOOK || 'http://localhost:6006/';
const STORY = 'enterprise-components-input-text-input--playground';
const ARGS = { label: 'First Name', placeholder: 'Enter your first name (e.g. Ada)', help: 'Use your official name as per government ID' };
const FORM_VALUE = 'Ada';
const MAX_SHARE = 1;
const VIEWS = [
  { name: 'write-only', mode: 'WRITE_ONLY', isEdit: false, file: 'real-vs-storybook.png' },
  { name: 'read-write read view', mode: 'READ_WRITE', isEdit: false, file: 'real-vs-storybook-rw-read.png' },
  { name: 'read-write edit view', mode: 'READ_WRITE', isEdit: true, file: 'real-vs-storybook-rw-edit.png' },
];

/** In READ_WRITE, a click on the read view opens the editor. Then the pointer leaves, so no hover. */
async function openEditor(page, context, view) {
  if (!view.isEdit) return;
  await context.locator(`${PREFIX}-field-view`).click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(600);
}

async function storybookCrop(browser, view) {
  const page = await browser.newPage({ viewport: { width: 900, height: 360 } });
  await page.goto(`${STORYBOOK}iframe.html?id=${STORY}&viewMode=story&args=mode:${view.mode}`, { waitUntil: 'load', timeout: 90000 });
  const host = page.locator(`${PREFIX}-text-input`);
  await host.waitFor({ timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  await openEditor(page, page.mainFrame(), view);
  const box = await host.boundingBox();
  return { width: Math.round(box.width), image: await host.screenshot() };
}

async function previewCrop(browser, width, view) {
  const page = await browser.newPage({ viewport: { width: 900, height: 360 } });
  await page.goto(BASE);
  await page.evaluate(({ width: frameWidth }) => {
    document.body.innerHTML = `<iframe id="frame" sandbox="allow-scripts" style="border:0;width:${frameWidth}px;height:200px" src="preview/index.html?entry=TextInputComponent"></iframe>`;
    document.body.style.cssText = 'margin:0;background:#fff';
  }, { width: width + 16 });
  const frame = page.frameLocator('#frame');
  await frame.locator(`${PREFIX}-text-input mat-form-field`).waitFor();
  await page.evaluate(({ args, formValue }) => {
    document.getElementById('frame').contentWindow.postMessage({ type: 'set-inputs', inputs: args, formValue }, '*');
  }, { args: { ...ARGS, mode: view.mode }, formValue: FORM_VALUE });
  await page.waitForTimeout(1200);
  await openEditor(page, frame, view);
  return frame.locator(`${PREFIX}-text-input`).screenshot();
}

/** Puts both crops side by side and counts pixels that differ by more than a small threshold. */
async function compose(browser, left, right, view) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 400 } });
  const src = (image) => `data:image/png;base64,${image.toString('base64')}`;
  await page.setContent(`<body style="margin:0;padding:16px;font:13px sans-serif;background:#eef1f5">
    <p><b>Library Storybook</b> (${STORY}, ${view.name})</p><img id="a" src="${src(left)}" style="background:#fff">
    <p><b>neo-docs live preview</b> (sandboxed iframe, same args)</p><img id="b" src="${src(right)}" style="background:#fff">
    <p id="diff"></p></body>`);
  const share = await page.evaluate(async () => {
    const [a, b] = [document.getElementById('a'), document.getElementById('b')];
    await Promise.all([a.decode(), b.decode()]);
    const width = Math.min(a.naturalWidth, b.naturalWidth);
    const height = Math.min(a.naturalHeight, b.naturalHeight);
    const read = (image) => { const canvas = new OffscreenCanvas(width, height); const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); return context.getImageData(0, 0, width, height).data; };
    const [pa, pb] = [read(a), read(b)];
    let differ = 0;
    for (let i = 0; i < pa.length; i += 4) if (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]) > 48) differ++;
    const text = `${a.naturalWidth}x${a.naturalHeight} vs ${b.naturalWidth}x${b.naturalHeight}; ${((100 * differ) / (width * height)).toFixed(2)}% of pixels differ`;
    document.getElementById('diff').textContent = text;
    return { text, share: (100 * differ) / (width * height), isSameSize: a.naturalWidth === b.naturalWidth && a.naturalHeight === b.naturalHeight };
  });
  await page.screenshot({ path: path.join(SHOTS, view.file), fullPage: true });
  await page.close();
  return share;
}

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const view of VIEWS) {
    const storybook = await storybookCrop(browser, view);
    const preview = await previewCrop(browser, storybook.width, view);
    const result = await compose(browser, storybook.image, preview, view);
    const isOk = result.isSameSize && result.share <= MAX_SHARE;
    if (!isOk) failed++;
    console.log(`${isOk ? 'PASS' : 'FAIL'}  compare ${view.name}: ${result.text}`);
  }
  console.log(`${VIEWS.length - failed}/${VIEWS.length} checks passed`);
  process.exitCode = failed ? 1 : 0;
  await browser.close();
})();

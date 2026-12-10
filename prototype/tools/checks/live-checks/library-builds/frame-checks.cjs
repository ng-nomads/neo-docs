/**
 * Browser checks of the preview frames of a multi-library build. Each frame is opened the way the shell
 * opens it: a sandboxed iframe (`allow-scripts`, opaque origin) on a page of the static server.
 */

/** The page that holds the frame: on the static server, as the shell is (Chrome blocks localhost frames in about:blank). */
const HOST_PAGE = 'frame-host.html';
const HOST_HTML = '<!doctype html><html><body><iframe id="frame" sandbox="allow-scripts" style="width:600px;height:300px"></iframe></body></html>\n';

/** Writes the host page into the served folder. */
function writeHostPage(folder) {
  require('fs').writeFileSync(require('path').join(folder, HOST_PAGE), HOST_HTML);
}

/** Opens one preview frame and returns what the checks need. */
async function openFrame(page, base, previewPath, query) {
  await page.goto(`${base}${HOST_PAGE}`);
  await page.evaluate((src) => { document.getElementById('frame').src = src; }, `${base}${previewPath}index.html?${query}`);
  const frameElement = await page.waitForSelector('iframe');
  const frame = await frameElement.contentFrame();
  await frame.waitForFunction(() => document.body.dataset.status, null, { timeout: 15000 });
  return frame.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const stage = document.querySelector('.neo-stage');
    return {
      status: document.body.dataset.status,
      library: document.documentElement.dataset.neoLibrary || '',
      surface: root.getPropertyValue('--acme-chart-surface').trim(),
      accent: root.getPropertyValue('--acme-accent').trim(),
      styles: [...document.querySelectorAll('link[rel=stylesheet]')].map((link) => link.getAttribute('href')),
      tags: stage ? [...stage.querySelectorAll('*')].map((element) => element.localName) : [],
    };
  });
}

/**
 * The frame checks of docs/MULTI-LIBRARY.md 10, phase 6 step 4, on one preview folder.
 * @param report the check report (live-browser.cjs)
 * @param label  a short name of the build in the check lines
 */
async function checkFrames(page, base, previewPath, report, label) {
  const core = await openFrame(page, base, previewPath, 'lib=ui-core&entry=ButtonComponent');
  report.check(`${label}: a ui-core frame renders acme-button with the ui-core theme and no ui-charts theme`, core.status === 'ok' && core.tags.includes('acme-button') && core.accent === '#3557d4' && !core.surface, JSON.stringify(core));
  report.check(`${label}: the library style bundle is a hashed file`, core.styles.some((href) => /^lib-ui-core\.[0-9a-f]{10}\.css$/.test(href)), core.styles.join(' '));
  const charts = await openFrame(page, base, previewPath, 'lib=ui-charts&entry=LegendComponent');
  report.check(`${label}: a ui-charts frame has its dark theme (--acme-chart-surface)`, charts.library === 'ui-charts' && charts.surface === '#101820' && !charts.accent, JSON.stringify(charts));
  const forms = await openFrame(page, base, previewPath, 'lib=ui-forms&entry=TextFieldComponent');
  report.check(`${label}: the ui-forms text field renders the ui-core button, with the ui-core theme (dependsOn)`, forms.status === 'ok' && forms.tags.includes('acme-button') && forms.accent === '#3557d4' && !forms.surface, JSON.stringify(forms.tags));
  const coreBadge = await openFrame(page, base, previewPath, 'lib=ui-core&entry=BadgeComponent');
  const chartBadge = await openFrame(page, base, previewPath, 'lib=ui-charts&entry=BadgeComponent');
  report.check(`${label}: both BadgeComponent classes render their own component`, coreBadge.tags.includes('acme-badge') && chartBadge.tags.includes('acme-chart-badge'), `${coreBadge.tags[0]} / ${chartBadge.tags[0]}`);
  const fallback = await openFrame(page, base, previewPath, 'entry=ButtonComponent');
  report.check(`${label}: with no ?lib the frame shows the default library`, fallback.library === 'ui-core' && fallback.tags.includes('acme-button'), fallback.library);
}

module.exports = { openFrame, checkFrames, writeHostPage };

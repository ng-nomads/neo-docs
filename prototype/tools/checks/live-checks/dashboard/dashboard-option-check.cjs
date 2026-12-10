/**
 * Dashboard off checks. First the dev page with the off meta tag added to the head of the
 * index page. Then the static build with the option on and off, read from the built files.
 */
const fs = require('fs');
const path = require('path');
const { BASE, OUT } = require('../live-browser.cjs');
const { readConfig, PREVIEW, FONT_CACHE } = require('../../../../../preview/tools/read-config.cjs');
const { bundleShell } = require('../../../cli/site-build/bundle-shell.cjs');
const { isInventoryFile } = require('./dashboard-lazy-check.cjs');
const { openPage } = require('./dashboard-inventory.cjs');
const { PREFIX } = require('../library-names.cjs');

const SITE_ROOT = path.join(__dirname, '../../../../');
const OFF_META = '<meta name="neo-dashboard" content="off">';

async function checkDashboardOff(browser, errors, report) {
  const page = await openPage(browser, errors);
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.route((url) => url.pathname === '/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('</head>', `${OFF_META}\n</head>`) });
  });
  await page.goto(`${BASE}#/dashboard`);
  await page.waitForSelector('.crumbs, #page h1', { timeout: 30000 });
  await page.waitForTimeout(1000);
  report.check('dashboard off: no Dashboard link in the header', (await page.locator('#dashboardLink').count()) === 0);
  report.check('dashboard off: the route #/dashboard shows no dashboard page', (await page.locator('.dash-overview').count()) === 0);
  await page.goto(`${BASE}#/${PREFIX}-text-input/overview`);
  await page.waitForSelector('#page h1');
  await page.waitForTimeout(1000);
  const hasInventoryRequest = requests.some(isInventoryFile);
  report.check('dashboard off: no technical section and no inventory request', (await page.locator('#tech').count()) === 0 && !hasInventoryRequest);
  await page.context().close();
}

/** Builds the shell into a fresh folder and returns what the build has for the dashboard. */
async function buildAndRead(isOn) {
  const outDir = path.join(OUT, `dashboard-build-${isOn ? 'on' : 'off'}`);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  const config = readConfig();
  await bundleShell({ esbuild: require(path.join(PREVIEW, 'node_modules/esbuild')), siteRoot: SITE_ROOT, dataDir: path.dirname(config.data), outDir, cacheDir: FONT_CACHE, theme: config.theme, dashboard: isOn });
  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  return {
    hasInventoryAsset: fs.readdirSync(path.join(outDir, 'assets')).some((file) => /^inventory\..+\.js$/.test(file)),
    hasInventoryMeta: html.includes('name="neo-data-inventory"'),
    hasOffMeta: html.includes(OFF_META),
    hasLink: html.includes('id="dashboardLink"'),
  };
}

async function checkStaticBuild(report) {
  const on = await buildAndRead(true);
  report.check('static build, dashboard on: inventory asset, meta tag and Dashboard link', on.hasInventoryAsset && on.hasInventoryMeta && on.hasLink && !on.hasOffMeta, JSON.stringify(on));
  const off = await buildAndRead(false);
  report.check('static build, dashboard off: no inventory, off meta tag, no Dashboard link', !off.hasInventoryAsset && !off.hasInventoryMeta && off.hasOffMeta && !off.hasLink, JSON.stringify(off));
}

module.exports = { checkDashboardOff, checkStaticBuild };

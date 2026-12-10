/**
 * The static build part of the guides check. It builds the site into .cache/live-checks/site (as
 * the static build check does), serves it with the plain static server and checks:
 * - the guides ship as hashed files: the index named by `<meta name="neo-data-guides">` with the
 *   hashed page URLs, no unhashed guide scripts in data/, data/guides.json kept for tools;
 * - the Mermaid chunk ships in assets/mermaid/ and the meta tag names it; the shell bundle has no
 *   Mermaid code; a site with no diagram gets no chunk and no meta tag;
 * - a component page loads no guide and no Mermaid file; the mermaid guide loads them and draws,
 *   also under the strict shell CSP of PLAN.md 5.7 (inline head scripts allowed by hash only).
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { OUT } = require('../live-browser.cjs');
const { startStaticServer } = require('../static-build/static-server.cjs');
const { addMermaid } = require('../../../cli/site-build/mermaid-chunk.cjs');
const { PREFIX } = require('../library-names.cjs');

const SITE = path.join(OUT, 'site');
const PORT = Number(process.env.GUIDES_BUILD_PORT || 8896);
const BASE = `http://localhost:${PORT}/`;
const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');

const metaOf = (html, name) => (html.match(new RegExp(`<meta name="${name}" content="([^"]+)">`)) || [])[1] || '';

/** The CSP of the shell (PLAN.md 5.7), with the inline scripts of the page allowed by their hash. */
function shellPolicy(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => `'sha256-${crypto.createHash('sha256').update(match[1]).digest('base64')}'`);
  return `default-src 'self'; script-src 'self' ${hashes.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' https:; font-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`;
}

function checkFiles(report) {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const indexUrl = metaOf(html, 'neo-data-guides');
  const indexText = indexUrl && fs.existsSync(path.join(SITE, indexUrl)) ? fs.readFileSync(path.join(SITE, indexUrl), 'utf8') : '';
  const index = indexText.startsWith('window.NEO_GUIDES = ') ? JSON.parse(indexText.slice('window.NEO_GUIDES = '.length).replace(/;\s*$/, '')) : null;
  const pagesOk = index && index.guides.every((guide) => fs.existsSync(path.join(SITE, index.pageUrls[guide.slug] || 'missing')));
  report.check('the guide index is a hashed asset named by its meta tag, with hashed page URLs', /^assets\/guides\.[0-9a-f]{10}\.js$/.test(indexUrl) && !!pagesOk, `${indexUrl}, ${index ? index.count : 0} guides`);
  const isDataClean = !fs.existsSync(path.join(SITE, 'data/guides.js')) && !fs.existsSync(path.join(SITE, 'data/guides')) && fs.existsSync(path.join(SITE, 'data/guides.json'));
  report.check('no unhashed guide scripts in data/ (data/guides.json kept for tools)', isDataClean);
  const mermaidUrl = metaOf(html, 'neo-mermaid');
  const parts = fs.existsSync(path.join(SITE, 'assets/mermaid')) ? fs.readdirSync(path.join(SITE, 'assets/mermaid')) : [];
  report.check('the Mermaid chunk is in assets/mermaid/ and its meta tag names the entry', /^assets\/mermaid\/mermaid\.\w+\.js$/.test(mermaidUrl) && fs.existsSync(path.join(SITE, mermaidUrl)), `${parts.length} files`);
  const shell = fs.readdirSync(path.join(SITE, 'assets')).filter((name) => /^main\..*\.js$/.test(name)).map((name) => fs.readFileSync(path.join(SITE, 'assets', name), 'utf8')).join('');
  report.check('the shell bundle has no Mermaid code (it loads the chunk with import())', shell.length > 0 && !/flowchart-v2|sequenceDiagram/.test(shell), `${(shell.length / 1024).toFixed(0)} kB`);
  return html;
}

/** A data folder with no diagram: the build adds no chunk and no meta tag. */
function checkNoDiagram(report) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-guides-'));
  try {
    fs.writeFileSync(path.join(scratch, 'library.json'), JSON.stringify({ entries: [{ docs: [{ html: '<pre class="code"><code>x</code></pre>' }] }] }));
    const result = addMermaid('<head></head>', { esbuild: null, dataDir: scratch, outDir: scratch });
    report.check('a site with no diagram ships no Mermaid chunk and no meta tag', !result.written.length && !result.html.includes('neo-mermaid') && !fs.existsSync(path.join(scratch, 'assets')));
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

async function checkPages(browser, report, html) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const requests = [];
  const violations = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('console', (message) => { if (/Content Security Policy/.test(message.text()) && !/'data:image/.test(message.text())) violations.push(message.text().slice(0, 120)); });
  await page.route(BASE, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': shellPolicy(html) } });
  });
  await page.goto(`${BASE}#/${PREFIX}-button/overview`);
  await page.waitForSelector('.page-head h1');
  await page.waitForTimeout(1500);
  report.check('a component page loads no guide file and no Mermaid file', !requests.some((url) => /assets\/(guides|mermaid)/.test(url)));
  const guide = JSON.parse(fs.readFileSync(path.join(SITE, 'data/guides.json'), 'utf8')).guides.find((candidate) => candidate.hasMermaid);
  await page.goto(`${BASE}#/guides/${guide.slug}`);
  const isDrawn = await page.waitForSelector('figure.diagram[data-state="drawn"] svg', { timeout: 20000 }).then(() => true, () => false);
  const loaded = requests.filter((url) => url.includes('assets/mermaid/')).length;
  report.check('the mermaid guide loads the chunk and draws under the strict shell CSP', isDrawn && loaded > 0 && !violations.length, `${loaded} chunk files${violations.length ? `; ${violations[0]}` : ''}`);
  await page.close();
}

/** Builds the site, then runs the file and page checks. */
async function checkStaticBuild(browser, report) {
  try {
    execFileSync(process.execPath, [CLI, 'build', '--out', SITE], { stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    report.check('neo-docs build passes its guards', false, String(error.stdout || error.message).trim().split('\n').slice(-2).join(' / '));
    return;
  }
  const html = checkFiles(report);
  checkNoDiagram(report);
  const server = await startStaticServer(SITE, PORT);
  try {
    await checkPages(browser, report, html);
  } finally {
    server.close();
  }
}

module.exports = { checkStaticBuild };

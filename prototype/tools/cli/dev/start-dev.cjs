/**
 * `neo-docs dev`: serves the site, watches the library and the docs, rebuilds only what a change
 * needs, and tells the open shells by server-sent events (dev-events.cjs).
 * Start: the server answers at once with the last output. Then a full prepare (extraction, fonts,
 * generated inputs) and the Angular watch build. A config change starts all of that again.
 * The dev client (client/) exists only here: the site server puts it into index.html.
 * `--shell-only`: no preview build and no generated inputs; only the shell data (for the checks,
 * which run a second dev server on a scratch library next to the main one).
 * Quality (lint, tests, coverage, format on save) runs only when the config turns it on (dev-quality.cjs).
 * The Mermaid chunk (data/mermaid/) is made once per mermaid version (site-build/mermaid-chunk.cjs).
 */
const { readConfig, SITE_DATA } = require('../../../../preview/tools/read-config.cjs');
const { createDevEvents } = require('./server/dev-events.cjs');
const { startSiteServer } = require('./server/site-server.cjs');
const { createThemeHead } = require('./server/dev-theme-head.cjs');
const { startSession, relative, errorOf } = require('./dev-session.cjs');
const { queueChanges } = require('./dev-changes.cjs');

/** `site.llms` of the config of now. A config error counts as off: the page shows the error. */
function isLlmsOn() {
  try { return readConfig().llms; } catch { return false; }
}

async function startDev({ siteRoot, host = '127.0.0.1', port = 8888, isStrictPort = false, isShellOnly = false }) {
  const dev = { events: createDevEvents(), queued: {}, isBusy: false, isRestart: false, isShellOnly, isQualityPending: false, session: null };
  dev.onChanges = (files, needs) => queueChanges(dev, files, needs);
  const layout = {
    layoutFile: () => (dev.session ? dev.session.config : readConfig()).layout,
    onSaved: (file) => dev.onChanges([file], { layout: true }),
  };
  const started = await startSiteServer({ root: siteRoot, dataRoot: SITE_DATA, host, port, isStrict: isStrictPort, events: dev.events, layout, themeHead: createThemeHead(readConfig), isLlmsOn });
  if (started.port !== port) console.log(`neo-docs dev: port ${port} is in use, so the server uses port ${started.port}.`);
  console.log(`neo-docs dev: http://localhost:${started.port}/ (site ${relative(siteRoot)})`);
  dev.port = started.port;
  try {
    dev.session = await startSession(dev);
  } catch (error) {
    console.log(`neo-docs dev: ${error.message}`);
    dev.events.fail('library', errorOf(error));
  }
  return dev;
}

module.exports = { startDev };

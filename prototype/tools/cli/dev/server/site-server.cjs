/**
 * The HTTP server of `neo-docs dev`. Node only, no dependencies.
 * - Serves the site folder (shell, data, preview) for GET and HEAD.
 * - Cache: files with a content hash in the name (`name.0123456789.woff2`) are cached for a year;
 *   every other file is `no-cache` (the browser asks again, so html, json and data are always new).
 * - `/preview/*` gets `Access-Control-Allow-Origin: *` (PLAN.md 5.1): the sandboxed preview has an
 *   opaque origin. The prototype preview needs it only when it fetches its fonts by itself.
 * - The dev client (js/dev-client/) and the layout editor (js/stage/layout-edit/) are dev-only
 *   modules: they are added to index.html here, after js/main.js, so they are never in a build. `/__neo-docs/events` is the event
 *   stream (dev-events.cjs); `POST /__neo-docs/layout` saves the note layout (layout-endpoint.cjs).
 * - Accepts only a local Host header (no DNS rebinding) and paths inside the site folder.
 * - `dataRoot` (installed neo-docs): data/ and preview/ come from this folder in the project, the
 *   shell from the package folder, which is only read (install/work-folders.cjs).
 * - `/llms.txt`, `/llms-full.txt` and `/llms/*` are made from the data for each request (tools/llms/),
 *   404 when `isLlmsOn()` is false (`site.llms`).
 */
const { listenOnFreePort } = require('./listen-port.cjs');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { answerLayoutSave } = require('./layout-endpoint.cjs');
const { isLlmsPath, llmsFiles } = require('../../../llms/llms-files.cjs');
const { THEME_PLACEHOLDER } = require('../../../theme/theme-head.cjs');

/** Dev-only site files: each module imports what it needs from the shell modules. */
const DEV_TAGS = [
  '<link rel="stylesheet" href="js/stage/layout-edit/layout-edit.css">',
  '<script type="module" src="js/stage/layout-edit/edit-mode.js"></script>',
  '<script type="module" src="js/dev-client/dev-client.js"></script>',
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.md': 'text/plain; charset=utf-8',
};
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const HASHED_NAME = /\.[0-9a-f]{8,}\.[a-z0-9]+$/;

const isLocalHost = (header = '') => LOCAL_HOSTS.has(header.replace(/:\d+$/, ''));

function cacheHeaders(urlPath) {
  const headers = { 'Cache-Control': HASHED_NAME.test(urlPath) ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (urlPath.startsWith('/preview/')) headers['Access-Control-Allow-Origin'] = '*';
  return headers;
}

/** index.html with the theme in place of its comment, and the layout editor and the dev client before </body>. */
function indexWithClient(file, themeHead) {
  const html = fs.readFileSync(file, 'utf8').replace(THEME_PLACEHOLDER, () => (themeHead ? themeHead() : ''));
  return html.replace('</body>', `${DEV_TAGS.join('\n')}\n</body>`);
}

/** The file for a URL path, or null when it is outside the folder or missing. */
function fileOf(root, urlPath) {
  const file = path.join(root, path.normalize(decodeURIComponent(urlPath)));
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
  return fs.existsSync(target) && fs.statSync(target).isFile() ? target : null;
}

function sendFile(request, response, file, urlPath, body) {
  const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', ...cacheHeaders(urlPath) };
  const content = body ?? fs.readFileSync(file);
  response.writeHead(200, { ...headers, 'Content-Length': Buffer.byteLength(content) });
  response.end(request.method === 'HEAD' ? undefined : content);
}

/** A file for AI tools, from the data of now. */
function answerLlms(options, request, response, urlPath) {
  const text = options.isLlmsOn() ? llmsFiles(path.join(options.dataRoot || options.root, 'data')).get(decodeURIComponent(urlPath).slice(1)) : undefined;
  if (text === undefined) { response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
  response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...cacheHeaders(urlPath) });
  response.end(request.method === 'HEAD' ? undefined : text);
}

function answerRequest(options, request, response) {
  if (!isLocalHost(request.headers.host)) { response.writeHead(403).end('Local requests only.'); return; }
  const route = new URL(request.url, 'http://localhost').pathname;
  if (route === '/__neo-docs/layout' && options.layout) { answerLayoutSave(options.layout, request, response).catch(() => response.destroy()); return; }
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  const urlPath = new URL(request.url, 'http://localhost').pathname;
  if (urlPath === '/__neo-docs/events') { options.events.attach(request, response); return; }
  if (isLlmsPath(urlPath)) { answerLlms(options, request, response, urlPath); return; }
  const file = (options.dataRoot && /^\/(data|preview)(\/|$)/.test(urlPath) && fileOf(options.dataRoot, urlPath)) || fileOf(options.root, urlPath);
  if (!file) { response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
  const isIndex = file === path.join(options.root, 'index.html');
  sendFile(request, response, file, urlPath, isIndex ? indexWithClient(file, options.themeHead) : undefined);
}

/** Starts the server. Resolves with { server, port } when it listens (listen-port.cjs picks the port). */
/**
 * `layout`: { layoutFile(), onSaved(file) } for the layout editor (layout-endpoint.cjs).
 * `themeHead`: a function that returns the theme HTML for the head (dev-theme-head.cjs).
 * `isLlmsOn`: a function that returns the `site.llms` option. Each request asks it.
 */
function startSiteServer({ root, dataRoot = null, host, port, isStrict, events, layout, themeHead, isLlmsOn = () => true }) {
  const options = { root: path.resolve(root), dataRoot: dataRoot && path.resolve(dataRoot), events, layout, themeHead, isLlmsOn };
  const server = http.createServer((request, response) => {
    try { answerRequest(options, request, response); } catch (error) {
      if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'text/plain' });
      response.end(`Server error: ${error.message}`);
    }
  });
  return listenOnFreePort(server, { wanted: port, host, isStrict }).then((usedPort) => ({ server, port: usedPort }));
}

module.exports = { startSiteServer };

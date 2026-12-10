/**
 * A plain static file server for the static build check, like any static host: GET and HEAD only,
 * a MIME type from the file extension, no CORS header, no cache rules, no dev code. Node only.
 */
const fs = require('fs');
const http = require('http');
const path = require('path');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.md': 'text/plain; charset=utf-8',
};

/** The file for a URL path inside `root` (a folder gives its index.html), or null. */
function fileOf(root, urlPath) {
  const file = path.join(root, path.normalize(decodeURIComponent(urlPath)));
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
  return fs.existsSync(target) && fs.statSync(target).isFile() ? target : null;
}

/** Serves `root` on 127.0.0.1:`port`. Resolves with the server when it listens. */
function startStaticServer(root, port) {
  const server = http.createServer((request, response) => {
    const file = fileOf(path.resolve(root), new URL(request.url, 'http://localhost').pathname);
    if (!['GET', 'HEAD'].includes(request.method) || !file) { response.writeHead(404).end(); return; }
    const content = fs.readFileSync(file);
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Length': content.length });
    response.end(request.method === 'HEAD' ? undefined : content);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

module.exports = { startStaticServer };

/**
 * Downloads a font stylesheet or a font file once and keeps it in a cache folder, so the next
 * build is offline and the same. The cache key is a hash of the URL.
 * Why the browser user agent: font services (for example Google Fonts) give WOFF2 files only to
 * a browser they know. A Node user agent gets TTF files, which are larger.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const BROWSER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const cacheNameOf = (url) => crypto.createHash('sha256').update(url).digest('hex').slice(0, 24);

/** The bytes of a URL: from the cache when it is there, else from the network (then cached). */
async function downloadOnce(url, cacheDir) {
  const file = path.join(cacheDir, cacheNameOf(url));
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const response = await fetch(url, { headers: { 'User-Agent': BROWSER_AGENT } }).catch((error) => {
    throw new Error(`fonts: cannot download ${url} (${error.message}). Connect once, or put the file in ${cacheDir}.`);
  });
  if (!response.ok) throw new Error(`fonts: ${url} answered HTTP ${response.status}.`);
  const bytes = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(file, bytes);
  return bytes;
}

/** A stylesheet from a URL (downloaded once) or from a local file. */
async function readStylesheet(source, cacheDir) {
  if (/^https?:\/\//.test(source)) return { text: (await downloadOnce(source, cacheDir)).toString('utf8'), base: source };
  return { text: fs.readFileSync(source, 'utf8'), base: source };
}

/** A font file named in a stylesheet: a URL, or a path next to a local stylesheet. */
async function readFontFile(url, base, cacheDir) {
  if (/^https?:\/\//.test(base)) return downloadOnce(new URL(url, base).href, cacheDir);
  if (/^https?:\/\//.test(url)) return downloadOnce(url, cacheDir);
  return fs.readFileSync(path.resolve(path.dirname(base), url));
}

module.exports = { readStylesheet, readFontFile };

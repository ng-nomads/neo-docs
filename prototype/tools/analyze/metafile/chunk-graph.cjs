/*
 * Initial and lazy files of a build. Initial: the files that the built index.html loads (scripts,
 * stylesheets, module preloads) and, from the metafile, every file they import with a static
 * `import` (kind import-statement), and so on. Every other output file is lazy.
 * The name of a file follows the Angular CLI table: `main-HASH.js` -> "main"; a lazy chunk
 * (`chunk-HASH.js`) gets the name of its entry file (`settings-page.ts` -> "settings-page").
 */
const path = require('path');

const REFERENCE = /<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"[^>]*>/gi;
const HASHED = /^(.+)-[A-Za-z0-9_]{8}\.(?:js|css|mjs)$/;

/** The local files that index.html names in a script or link tag (no URL with a host). */
function indexReferences(html) {
  const files = [...html.matchAll(REFERENCE)]
    .filter((match) => !/rel="(?:icon|manifest|preconnect|canonical)"/i.test(match[0]))
    .map((match) => match[1].split(/[?#]/)[0])
    .filter((file) => file && !/^([a-z]+:)?\/\//i.test(file) && !file.startsWith('data:'))
    .map((file) => file.replace(/^\.?\//, ''));
  return [...new Set(files)];
}

/** The output key of a file that index.html names: the same path, else the same file name. */
function outputKeyOf(outputs, file) {
  if (outputs[file]) return file;
  return Object.keys(outputs).find((key) => key === file || key.endsWith(`/${file}`) || path.posix.basename(key) === file) || null;
}

/**
 * @param {{ outputs: Record<string, any> }} metafile
 * @param {string} html the built index.html
 * @returns {Set<string>} the output keys of the initial files
 */
function initialOutputs(metafile, html) {
  const initial = new Set();
  const queue = indexReferences(html).map((file) => outputKeyOf(metafile.outputs, file)).filter(Boolean);
  while (queue.length) {
    const key = queue.shift();
    if (initial.has(key)) continue;
    initial.add(key);
    (metafile.outputs[key].imports || []).filter((item) => item.kind === 'import-statement' && metafile.outputs[item.path]).forEach((item) => queue.push(item.path));
  }
  return initial;
}

/**
 * The name of an output file, as the Angular CLI prints it.
 * @param {string} key the output key
 * @param {{ entryPoint?: string }} output
 * @returns {string}
 */
function chunkName(key, output) {
  const match = path.posix.basename(key).match(HASHED);
  if (match && match[1] !== 'chunk') return match[1];
  if (output.entryPoint) return path.posix.basename(output.entryPoint).replace(/\.[cm]?[jt]s$/, '').replace(/\./g, '-');
  return '';
}

module.exports = { indexReferences, initialOutputs, chunkName, outputKeyOf };

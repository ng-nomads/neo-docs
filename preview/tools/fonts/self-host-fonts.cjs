/**
 * Self-hosts the fonts of the config (`preview.fonts`: font stylesheet URLs or local CSS files).
 * Each font file is downloaded once into the cache folder and written into the output folder
 * with a content hash in its name. The manifest `fonts.json` lists every face:
 * { family, file, descriptors }. Faces that share a file share one entry in `files`.
 * Why: the preview frame has an opaque origin, so it cannot load fonts by itself from a host with
 * no CORS header. The shell (same origin) loads the files once and gives the bytes to each frame
 * (PLAN.md "Preview fonts"). The built site makes no font calls to other hosts.
 * Returns the other rules of the stylesheets (for example an icon class) for the preview head.
 */
const crypto = require('crypto');
const { readStylesheet, readFontFile } = require('./font-download.cjs');
const { splitFontCss } = require('./font-css.cjs');
const { writeFolder } = require('../generate/write-if-changed.cjs');

const slugOf = (family) => family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'font';
const extensionOf = (url) => (url.match(/\.(woff2|woff|ttf|otf)(?:[?#]|$)/) || [, 'woff2'])[1];

/** Adds the font file to `files` (name -> bytes) and returns its name. */
async function addFontFile(face, base, cacheDir, files) {
  const bytes = await readFontFile(face.url, base, cacheDir);
  const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  const file = `${slugOf(face.family)}.${hash}.${extensionOf(face.url)}`;
  files[file] = bytes;
  return file;
}

/**
 * Reads the stylesheets and the font files (from the cache, else the network). Writes nothing.
 * @returns {{ files: Record<string, Buffer>, faces: {family, file, descriptors}[], rules: string }}
 */
async function collectFonts(sources, cacheDir) {
  const files = {};
  const faces = [];
  const rules = [];
  for (const source of sources) {
    const sheet = await readStylesheet(source, cacheDir);
    const split = splitFontCss(sheet.text);
    if (split.rules) rules.push(split.rules);
    for (const face of split.faces) {
      faces.push({ family: face.family, file: await addFontFile(face, sheet.base, cacheDir, files), descriptors: face.descriptors });
    }
  }
  return { files, faces, rules: rules.join('\n\n') };
}

/** The manifest `fonts.json`: the files (name, size) and the faces. */
const manifestOf = (files, faces) => ({ files: Object.entries(files).map(([file, bytes]) => ({ file, bytes: bytes.length })), faces });

/** @returns {{ rules: string, manifest: { files: {file, bytes}[], faces: {family, file, descriptors}[] } }} */
async function selfHostFonts(sources, { cacheDir, outDir }) {
  const { files, faces, rules } = await collectFonts(sources, cacheDir);
  const manifest = manifestOf(files, faces);
  writeFolder(outDir, { ...files, 'fonts.json': JSON.stringify(manifest, null, 1) });
  return { rules, manifest };
}

module.exports = { selfHostFonts, collectFonts, manifestOf };

/**
 * Images of the guides. A relative image of a guide is copied into the data folder with a content
 * hash in its name (`data/guide-files/upgrade.3f9a0c1b2d.png`), so a static host can cache it for a
 * long time and the build has it with no extra step. Only image files inside the library root are
 * copied; anything else is reported by the caller.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { rootOf } = require('./select-guides.cjs');

/** The folder of the copied images, under the data folder, and its URL from the shell page. */
const IMAGE_FOLDER = 'guide-files';
const IMAGE_TYPES = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.avif']);

const hashOf = (content) => crypto.createHash('sha256').update(content).digest('hex').slice(0, 10);

/** A safe file name: letters, digits, "-" and "_" only. */
const safeName = (name) => name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';

/**
 * Makes the copy function for one extract run.
 * @param options { roots: { libraryRoot, configDir }, dataDir } `dataDir` null: check only, nothing is written
 * @returns {(file: string) => string | null} the URL of the copy, or null when the file is not an image of the library
 */
function createImageCopier({ roots, dataDir }) {
  const copied = new Map();
  return (file) => {
    if (copied.has(file)) return copied.get(file);
    const root = rootOf(file, roots);
    const source = path.join(root.dir, root.rest);
    const extension = path.extname(file).toLowerCase();
    const isInside = source.startsWith(root.dir + path.sep);
    if (!isInside || !IMAGE_TYPES.has(extension) || !fs.existsSync(source) || !fs.statSync(source).isFile()) return null;
    const content = fs.readFileSync(source);
    const name = `${safeName(path.basename(file, path.extname(file)))}.${hashOf(content)}${extension}`;
    if (dataDir) {
      fs.mkdirSync(path.join(dataDir, IMAGE_FOLDER), { recursive: true });
      fs.writeFileSync(path.join(dataDir, IMAGE_FOLDER, name), content);
    }
    const url = `data/${IMAGE_FOLDER}/${name}`;
    copied.set(file, url);
    return url;
  };
}

/** Removes the copies of the last run, so a removed image does not stay in the build. */
function clearImages(dataDir) {
  fs.rmSync(path.join(dataDir, IMAGE_FOLDER), { recursive: true, force: true });
}

module.exports = { createImageCopier, clearImages, IMAGE_FOLDER };

/**
 * Paths and hashes of the quality steps. Every stored path is relative to the library root and
 * uses "/", so the cache and the reports are the same on every machine.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { listFiles } = require('../../extract/select/skip-folders.cjs');

const toPosix = (file) => file.split(path.sep).join('/');

/**
 * A library-relative path. A report made on another machine (CI) has another root: then the
 * path is cut at `anchor` (the project folder, for example "projects/my-lib/"), when it has it.
 */
function relativeToLibrary(file, { libraryRoot, anchor }) {
  const posix = toPosix(file.replace(/^file:\/\//, ''));
  const root = `${toPosix(libraryRoot)}/`;
  if (posix.startsWith(root)) return posix.slice(root.length);
  const at = anchor ? posix.indexOf(`/${anchor}`) : -1;
  if (at >= 0) return posix.slice(at + 1);
  return posix;
}

/** A short content hash (sha256, 16 hex characters). */
function hashText(text) {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

/** The hash of a file, or null when it does not exist. */
function hashFile(file) {
  try {
    return hashText(fs.readFileSync(file));
  } catch {
    return null;
  }
}

/** Every file below `folder` whose name matches `pattern`. Skips node_modules and dot folders. */
function findFiles(folder, pattern) {
  return listFiles(folder, (file, name) => pattern.test(name)).sort();
}

module.exports = { toPosix, relativeToLibrary, hashText, hashFile, findFiles };

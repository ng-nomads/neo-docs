/**
 * The loop guard of format on save. Format writes the file; the watcher then reports that write
 * as a new change. The guard keeps the hash of each own write. A change event whose file content
 * has that hash is our own write: it is skipped (no format, no lint, no test again).
 * The hash stays until the file has other content, because one write can give several watcher
 * events. A save with other content removes it, so the next real edit is handled.
 */
const { hashText } = require('../run/library-paths.cjs');

function createWriteGuard() {
  const ownWrites = new Map();
  return {
    /** Call it just before the write. */
    remember(file, text) {
      ownWrites.set(file, hashText(text));
    },
    /** True when `text` (the content now) is the content of our last write to `file`. */
    isOwnWrite(file, text) {
      if (!ownWrites.has(file)) return false;
      if (ownWrites.get(file) === hashText(text)) return true;
      ownWrites.delete(file);
      return false;
    },
    size: () => ownWrites.size,
  };
}

module.exports = { createWriteGuard };

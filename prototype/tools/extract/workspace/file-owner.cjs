/*
 * The owner of a source file (docs/MULTI-LIBRARY.md 2.5): the entry point whose folder is the longest
 * prefix of the file path. A secondary folder (`icons/`) wins over the primary folder (the library
 * root). A file under no entry point folder of any library is not a library file.
 * The entry points carry their library: `{ ...entryPoint, library }`.
 */
const path = require('path');

/**
 * @param entryPoints [{ folder, library, ... }] of every library
 * @returns {{ ownerOf(fileName): object | null, libraryOf(fileName): object | null }}
 */
function createFileOwner(entryPoints) {
  const ordered = [...entryPoints].sort((first, second) => second.folder.length - first.folder.length);
  const cache = new Map();

  function ownerOf(fileName) {
    if (cache.has(fileName)) return cache.get(fileName);
    const owner = ordered.find((entryPoint) => fileName.startsWith(entryPoint.folder + path.sep)) || null;
    cache.set(fileName, owner);
    return owner;
  }

  return { ownerOf, libraryOf: (fileName) => (ownerOf(fileName) || {}).library || null };
}

module.exports = { createFileOwner };

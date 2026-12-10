/**
 * Keeps parsed TypeScript files between two extract runs of `neo-docs dev` (the extract worker).
 * A file is parsed again only when its stamp (modified time and size) changes. A kept file keeps
 * its binding too, so the next program does not bind it again. This is what the TypeScript
 * language service does with its document registry.
 * A kept file is given back only for the same parse settings (language version, module format).
 * The library program and the examples program share one cache per TypeScript (sharedSourceCache):
 * both read the same package .d.ts files, so a cold extract parses them once, not twice.
 */
const fs = require('fs');

/** "mtime:size" of a file, or null when it is missing. */
function stampOf(fileName) {
  const stat = fs.statSync(fileName, { throwIfNoEntry: false });
  return stat ? `${stat.mtimeMs}:${stat.size}` : null;
}

/** A key for the parse settings, so a file parsed with other settings is not given back. */
function settingsKey(languageVersionOrOptions) {
  if (typeof languageVersionOrOptions !== 'object' || !languageVersionOrOptions) return String(languageVersionOrOptions);
  return `${languageVersionOrOptions.languageVersion}:${languageVersionOrOptions.impliedNodeFormat}`;
}

/**
 * @param typescript the TypeScript of the library
 * @returns {{ createHost(options, setParentNodes?), isSame(program): boolean, size(): number }}
 */
function createSourceCache(typescript) {
  const files = new Map();

  /** A compiler host that gives back the kept file when its stamp did not change. */
  function createHost(options, setParentNodes = undefined) {
    const host = typescript.createCompilerHost(options, setParentNodes);
    const readSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (fileName, languageVersionOrOptions, onError, shouldCreate) => {
      const stamp = stampOf(fileName);
      const key = `${fileName}|${settingsKey(languageVersionOrOptions)}`;
      const kept = files.get(key);
      if (kept && kept.stamp === stamp && !shouldCreate) return kept.sourceFile;
      const sourceFile = readSourceFile(fileName, languageVersionOrOptions, onError, shouldCreate);
      if (sourceFile && stamp) {
        sourceFile.version = stamp;
        files.set(key, { stamp, sourceFile });
      }
      return sourceFile;
    };
    return host;
  }

  /** True when no file of the program changed on disk since it was read. */
  function isSame(program) {
    return program.getSourceFiles().every((sourceFile) => sourceFile.version === undefined || sourceFile.version === stampOf(sourceFile.fileName));
  }

  return { createHost, isSame, size: () => files.size };
}

const sharedCaches = new WeakMap();

/** The one cache of this process for this TypeScript. */
function sharedSourceCache(typescript) {
  if (!sharedCaches.has(typescript)) sharedCaches.set(typescript, createSourceCache(typescript));
  return sharedCaches.get(typescript);
}

module.exports = { createSourceCache, sharedSourceCache, stampOf };

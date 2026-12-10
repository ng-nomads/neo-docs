/**
 * Writes generated files only when their content changes. The Angular watcher of `neo-docs dev`
 * rebuilds on every file event, so a file written again with the same text would cost a rebuild.
 */
const fs = require('fs');
const path = require('path');

/** Writes the file when its text (or bytes) differs. Returns true when it wrote. */
function writeIfChanged(file, content) {
  const next = Buffer.isBuffer(content) ? content : Buffer.from(String(content));
  if (fs.existsSync(file) && fs.readFileSync(file).equals(next)) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  return true;
}

/** Every file below a folder, as paths relative to it. */
function listFiles(folder, base = folder) {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((item) => {
    const full = path.join(folder, item.name);
    return item.isDirectory() ? listFiles(full, base) : [path.relative(base, full)];
  });
}

/**
 * Copies the changed files of `source` into `target`. With `removeStale`, files of `target` that
 * `source` does not have are removed, so both hold the same files.
 */
function syncFolder(source, target, { removeStale = true } = {}) {
  const wanted = new Set(listFiles(source));
  if (removeStale) listFiles(target).filter((file) => !wanted.has(file)).forEach((file) => fs.rmSync(path.join(target, file)));
  wanted.forEach((file) => writeIfChanged(path.join(target, file), fs.readFileSync(path.join(source, file))));
  fs.mkdirSync(target, { recursive: true });
}

/** Makes `folder` hold exactly the files of `files` (name -> text): writes changed, removes stale. */
function writeFolder(folder, files) {
  listFiles(folder).filter((file) => !Object.hasOwn(files, file)).forEach((file) => fs.rmSync(path.join(folder, file)));
  Object.entries(files).forEach(([file, text]) => writeIfChanged(path.join(folder, file), text));
  fs.mkdirSync(folder, { recursive: true });
}

module.exports = { writeIfChanged, syncFolder, writeFolder, listFiles };

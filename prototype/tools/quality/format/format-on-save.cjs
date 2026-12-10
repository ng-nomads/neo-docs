/**
 * The format step of a dev quality job (format.onSave). For each saved file:
 * 1. the write guard: an event caused by our own last write is dropped (no format, no lint,
 *    no test again), so format never starts itself in a loop;
 * 2. with format.onSave: the library's Prettier, then eslint --fix (format-file.cjs, in the lint
 *    worker); a changed text is written once, and the guard keeps its hash.
 * Only files in library.sourceDir with a source extension are formatted. Never in `neo-docs build`.
 * Returns the files that the job still needs to lint and test.
 */
const fs = require('fs');
const path = require('path');

const FORMAT_FILE = /\.(ts|html|scss|css)$/;

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

async function formatOneFile(context, file, text) {
  const reply = await context.worker.format(file, text);
  if (reply.text === text) return;
  context.guard.remember(file, reply.text);
  fs.writeFileSync(file, reply.text);
  context.formatWrites = (context.formatWrites || 0) + 1;
  context.log(`quality: formatted ${path.relative(context.libraryRoot, file)} (${reply.steps.join(', ')})`);
}

/**
 * @param context the session context (guard, worker, config, log)
 * @param files absolute paths of saved files
 * @returns {Promise<string[]>} the files to lint and test
 */
async function formatChangedFiles(context, files) {
  const kept = [];
  const isOnSave = context.config.quality.format.isOnSave;
  const sourceDir = context.config.sourceDir + path.sep;
  for (const file of files) {
    const text = readText(file);
    if (text !== null && context.guard.isOwnWrite(file, text)) continue;
    kept.push(file);
    if (!isOnSave || text === null || !file.startsWith(sourceDir) || !FORMAT_FILE.test(file)) continue;
    context.onStatus('Formatting 1 file…');
    await formatOneFile(context, file, text).catch((error) => context.log(`quality: format of ${path.relative(context.libraryRoot, file)} failed: ${error.message}`));
  }
  return kept;
}

module.exports = { formatChangedFiles };

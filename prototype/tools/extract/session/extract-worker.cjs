/**
 * The extract worker of `neo-docs dev`: a child process that stays alive between extract runs.
 * It keeps the TypeScript program (program-loader.cjs), so an .md, .html or guide edit does not
 * load the program again, and a .ts edit parses and binds only the changed files.
 * Message in:  { type: 'extract', id, options: { repoRoot, libraryDir, outputDir, configFile, changedFiles } }.
 * With more than one library it keeps a site session (site/site-session.cjs): a save extracts only
 * the library of the saved files again, and the libraries that use it when its exports change.
 * Message out: { id, lines } (the problem lines of main.cjs) or { id, error }.
 * Started and stopped by worker-client.cjs. Its stdout is not read; the profile table goes to stderr.
 * After each answer it runs a full garbage collection (--expose-gc), while the dev server waits for
 * the next change: without it the process grows about 20 MB per run before V8 collects.
 */
const { extractToFolder } = require('./extract-to-folder.cjs');
const { createProgramLoader } = require('./program-loader.cjs');
const { createSiteSession } = require('../site/site-session.cjs');
const { extractTimer } = require('../../profile/phase-timer.cjs');

const programLoader = createProgramLoader();
const session = createSiteSession();
let runs = 0;

process.on('message', (message) => {
  if (!message || message.type !== 'extract') return;
  extractTimer.reset();
  runs += 1;
  try {
    const { lines } = extractToFolder({ ...message.options, programLoader, session });
    extractTimer.print({ run: runs, program: programLoader.lastLoad() });
    process.send({ id: message.id, lines });
  } catch (error) {
    process.send({ id: message.id, error: String((error && error.stack) || error) });
  }
  if (global.gc) setImmediate(() => global.gc());
});

/**
 * The preview build of `neo-docs dev`: `ng build --watch` of the library's own Angular CLI.
 * The Angular builder (esbuild) rebuilds only what changed: about 1.5-2.5 s for a component change
 * in the trial library, against about 5 s for a first build. It watches the library sources and
 * preview/generated/ by itself.
 * After each good build, inline-scripts writes the preview folder of the site (minified: about
 * 0.3 s, and the frames then load the same size as in a build). The update goes out only when the
 * new preview differs from the one the shell has.
 * After a failed build, the errors go to the shell and the last good preview stays.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { inlineScripts } = require('../../../../../preview/tools/inline-scripts.cjs');
const { GENERATED, HOME } = require('../../../../../preview/tools/read-config.cjs');
const { ngOf } = require('../../../../../preview/tools/workspace/home-workspace.cjs');
const { createErrorReader, placeErrors, formatError } = require('./build-errors.cjs');
const { waitForOutput } = require('./output-ready.cjs');

/** The Angular output of dev. Not preview/dist, so a manual build does not race the watch. */
const DEV_DIST = path.join(HOME, '.cache/dev-dist');
/** Errors are on stderr and can come a moment after the "failed" line on stdout. */
const ERROR_FLUSH_MS = 200;
/** After a change that Angular reads, its rebuild starts in about 0.3 s. If none starts, stop waiting. */
const EXPECT_MS = 4000;

/** The preview workspace of a one-library config: the home workspace (more than one library: tools/workspace/). */
const HOME_WORKSPACE = { dir: HOME, devDist: DEV_DIST, generated: GENERATED };

const hashOf = (file) => (fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : '');

/**
 * @param options.workspace   the preview workspace (default: preview/); a preview group has its own
 * @param options.outputPath  the preview folder of the site for this workspace (default: config preview.outputPath)
 * @param options.keepFolders sub-folders of the output that other preview groups write (inline-scripts.cjs)
 */
function startPreviewWatch({ config, events, baseDir, workspace = HOME_WORKSPACE, outputPath = config.outputPath, keepFolders = [] }) {
  let reader = createErrorReader();
  let isBuilding = false;
  let expectTimer = null;
  let lastIndexHash = hashOf(path.join(outputPath, 'index.html'));
  const ng = ngOf(workspace);
  const child = spawn(process.execPath, [ng, 'build', '--watch', `--output-path=${workspace.devDist}`], {
    cwd: workspace.dir,
    env: { ...process.env, NG_CLI_ANALYTICS: 'false', NO_COLOR: '1', FORCE_COLOR: '0' },
  });

  async function onBuilt(since) {
    try {
      const distDir = path.join(workspace.devDist, 'browser');
      await waitForOutput(distDir, since);
      const indexFile = inlineScripts(outputPath, { distDir, keepFolders });
      const hash = hashOf(indexFile);
      const isNew = hash !== lastIndexHash;
      lastIndexHash = hash;
      events.finish('preview', { preview: isNew });
    } catch (error) {
      events.fail('preview', [{ file: '', line: 0, column: 0, level: 'error', message: error.message }]);
    }
  }

  function onFailed() {
    setTimeout(() => {
      const context = { buildDir: workspace.dir, generatedDir: workspace.generated, libraryRoot: config.libraryRoot, dataFile: config.data, baseDir };
      const errors = placeErrors(reader.errors(), context);
      errors.forEach((error) => console.log(`  ${formatError(error)}`));
      events.fail('preview', errors.length ? errors : [{ file: '', line: 0, column: 0, level: 'error', message: 'The preview build failed. See the terminal.' }]);
    }, ERROR_FLUSH_MS);
  }

  let buildStart = 0;
  function onLine(line) {
    if (process.env.NEO_DOCS_DEBUG) console.log(`  ng| ${line}`);
    reader.read(line);
    if (/^❯ (Building|Changes detected)/.test(line)) {
      reader = createErrorReader();
      buildStart = Date.now() - 50;
      isBuilding = true;
      clearTimeout(expectTimer);
      events.start('preview');
      console.log('preview: building');
    } else if (/Application bundle generation complete/.test(line)) {
      isBuilding = false;
      console.log(`preview: ${line.replace(/ - \S+$/, '')}`);
      onBuilt(buildStart);
    } else if (/Application bundle generation failed/.test(line)) {
      isBuilding = false;
      console.log(`preview: ${line.replace(/ - \S+$/, '')}`);
      onFailed();
    }
  }

  let rest = '';
  const onData = (chunk) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    lines.forEach(onLine);
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('exit', (code) => { if (code) console.log(`preview: the Angular watch stopped (exit ${code}).`); });
  /**
   * A change that Angular reads was seen (or generated inputs were written). The status says
   * "building" now, so the shell does not reload the data before the new preview is there.
   */
  function expectBuild() {
    if (isBuilding) return;
    events.start('preview');
    clearTimeout(expectTimer);
    expectTimer = setTimeout(() => { if (!isBuilding) events.finish('preview'); }, EXPECT_MS);
  }

  return { expectBuild, stop: () => { clearTimeout(expectTimer); child.kill(); } };
}

module.exports = { startPreviewWatch };

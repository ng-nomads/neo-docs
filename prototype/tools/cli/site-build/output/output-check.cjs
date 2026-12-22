/**
 * The checks of a site build output: no dev code, no remote font host, no folder of the build machine.
 */
const fs = require('fs');
const path = require('path');
const { readConfig, HOME, ROOT } = require('../../../../../preview/tools/read-config.cjs');
const { listFiles } = require('../../../../../preview/tools/generate/write-if-changed.cjs');
const { libraryRootsOf } = require('../../../../../preview/tools/strip-paths.cjs');
const { findMachineFolders } = require('../machine-folders.cjs');

/** Dev-only code: the dev client and the layout editor (js/stage/layout-edit/ with its arrow handles, never in index.html). */
const FORBIDDEN = [/__neo-docs/, /EventSource/, /layout-edit/, /wire-grip/, /data-act="edit-layout"/, /fonts\.googleapis\.com/, /fonts\.gstatic\.com/];
/**
 * Guide text: sanitized markdown HTML (no script, link or style tag can be in it), so a URL in it is
 * text for the reader, not code that loads. The trial README names the Google Fonts URLs, for example.
 */
const GUIDE_TEXT = /^(data\/guides\.json|assets\/guides\.[0-9a-f]{10}\.js|assets\/guides\/.*\.js|data\/libraries\/[^/]+\/guides\.json|assets\/libraries\/[^/]+\/guides(\.[0-9a-f]{10}\.js|\/.*\.js))$/;

/** Text files of the output that name a dev or remote thing. */
function findForbidden(outDir) {
  return listFiles(outDir).filter((file) => /\.(html|js|css|json)$/.test(file) && !GUIDE_TEXT.test(file.split(path.sep).join('/'))).flatMap((file) => {
    const text = fs.readFileSync(path.join(outDir, file), 'utf8');
    return FORBIDDEN.filter((pattern) => pattern.test(text)).map((pattern) => `${file}: ${pattern.source}`);
  });
}

/** Text files of the output that hold the home folder, the workspace root, a library root or the tmp folder of this machine. */
function findMachinePaths(outDir) {
  return findMachineFolders(outDir, [ROOT, process.cwd(), HOME, ...libraryRootsOf(readConfig())]);
}

module.exports = { findForbidden, findMachinePaths };

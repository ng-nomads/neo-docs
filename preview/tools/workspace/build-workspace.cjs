/**
 * Builds the preview of more than one library: one `ng build` per preview group, in its own preview
 * workspace (preview-workspace.cjs), with the library's own Angular CLI. Then inline-scripts writes
 * each group into the preview folder of the site: the default group into `preview/`, another group
 * into `preview/<name>/` (tools/profiles/preview-groups.cjs).
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { inlineScripts } = require('../inline-scripts.cjs');
const { groupOutput } = require('../profiles/preview-groups.cjs');
const { prepareGroups } = require('./prepare-workspace.cjs');
const { createPhaseTimer } = require('../../../prototype/tools/profile/phase-timer.cjs');
const { ngOf } = require('./home-workspace.cjs');

/** The sub-folders of the default preview folder that belong to the other groups: inline-scripts keeps them. */
const otherGroupFolders = (groups) => groups.filter((group) => group.name).map((group) => group.name);

/**
 * @param config  the config (read-config.cjs) with the build overrides (data, sidecarData, layoutData)
 * @param options.outputPath the preview folder of the site
 * @param options.slugs      the libraries to build (default: the plan)
 * @param options.variant    the workspace variant (`split-<slug>`)
 * @param options.distOf     (workspace) -> the Angular output folder (default: its build-dist)
 * @param options.timer      a phase timer (prototype/tools/profile/phase-timer.cjs)
 * @returns the groups
 */
async function buildGroups(config, { outputPath, slugs = null, variant = '', distOf = (workspace) => workspace.buildDist, timer = createPhaseTimer('preview') } = {}) {
  const groups = await timer.measure('preview > prepare (generate steps, fonts)', () => prepareGroups(config, { slugs, variant }));
  for (const group of groups) {
    const distDir = distOf(group.workspace);
    timer.measure('preview > ng build', () => execFileSync(process.execPath, [ngOf(group.workspace), 'build', `--output-path=${distDir}`], {
      cwd: group.workspace.dir,
      stdio: ['ignore', 'inherit', 'inherit'],
      env: { ...process.env, NG_CLI_ANALYTICS: 'false' },
    }));
    const target = groupOutput(outputPath, group);
    const keepFolders = group.isDefault ? otherGroupFolders(groups) : [];
    timer.measure('preview > inline scripts', () => inlineScripts(target, { distDir: path.join(distDir, 'browser'), keepFolders, previewFolders: [group.workspace.dir] }));
  }
  return groups;
}

/**
 * The style files of one preview folder get a content hash in their name: `styles.css` and the
 * library bundles `lib-<slug>.css`. index.html names them in a link tag (styles) or in the inline
 * profile data (bundles: `"lib-<slug>.css"`), so both forms are replaced.
 */
function hashGroupStyles(previewFolder, writeHashed) {
  const indexFile = path.join(previewFolder, 'index.html');
  let html = fs.readFileSync(indexFile, 'utf8');
  for (const name of fs.readdirSync(previewFolder).filter((file) => file.endsWith('.css')).sort()) {
    const hashed = writeHashed(previewFolder, '.', name, fs.readFileSync(path.join(previewFolder, name)));
    fs.rmSync(path.join(previewFolder, name));
    html = html.split(`href="${name}"`).join(`href="${hashed}"`).split(`"${name}"`).join(`"${hashed}"`).split(`\\"${name}\\"`).join(`\\"${hashed}\\"`);
  }
  fs.writeFileSync(indexFile, html);
}

module.exports = { buildGroups, hashGroupStyles, ngOf, otherGroupFolders };

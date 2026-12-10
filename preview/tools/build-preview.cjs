#!/usr/bin/env node
/**
 * Builds the preview app for the library in the neo-docs config:
 * prepare-build (generated inputs), `ng build` with the library's own Angular CLI, then
 * inline-scripts (one HTML file that a sandboxed iframe can load from any static host).
 * Usage: node tools/build-preview.cjs [--config <neo-docs.config.json>]
 * `neo-docs build` calls buildPreview with its own data folder, Angular output and output folder,
 * so it does not touch the files of a running `neo-docs dev`.
 */
const { execFileSync } = require('child_process');
const path = require('path');
const { prepare } = require('./prepare-build.cjs');
const { inlineScripts } = require('./inline-scripts.cjs');
const { createPhaseTimer } = require('../../prototype/tools/profile/phase-timer.cjs');
const { HOME } = require('./read-config.cjs');
const { ngOf } = require('./workspace/home-workspace.cjs');

/** The Angular workspace of one library: preview/ (checkout) or `.neo-docs/preview/` (installed). */
const PREVIEW = HOME;
const DIST = path.join(PREVIEW, 'dist');

/**
 * @param options.overrides config values to replace (data, sidecarData)
 * @param options.distDir   the Angular output folder (default <home>/dist; the files go in its `browser` folder)
 * @param options.outputPath the preview folder of the site (default: config preview.outputPath)
 * @param options.timer     a phase timer (prototype/tools/profile/phase-timer.cjs) for the build table
 */
async function buildPreview({ overrides = {}, distDir = DIST, outputPath, timer = createPhaseTimer('preview') } = {}) {
  const config = await timer.measure('preview > prepare (generate steps, fonts)', () => prepare(overrides));
  timer.measure('preview > ng build', () => execFileSync(process.execPath, [ngOf({ dir: PREVIEW }), 'build', `--output-path=${distDir}`], {
    cwd: PREVIEW,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, NG_CLI_ANALYTICS: 'false' },
  }));
  // A string --output-path puts the files in a `browser` folder below it.
  timer.measure('preview > inline scripts', () => inlineScripts(outputPath || config.outputPath, { distDir: path.join(distDir, 'browser') }));
  return config;
}

if (require.main === module) buildPreview().catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { buildPreview, PREVIEW };

#!/usr/bin/env node
/**
 * Writes every generated input of the preview build from the neo-docs config:
 * the library hooks (generate/write-hooks.cjs), the self-hosted fonts (fonts/), the outputs of the
 * library's own generate steps (for example Tailwind), the component registry, the example
 * components and the sidecar data for the shell.
 * It only reads the library. It writes into the generated folder of the preview workspace (HOME:
 * preview/ in the checkout, `.neo-docs/preview/` when installed) and the sidecar data file, and it
 * writes a file only when its content changes (the dev watcher rebuilds on every write).
 * `neo-docs dev` calls the steps one by one: refreshLibraryData after a library or docs change.
 */
const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const { readConfig, GENERATED, HOME, FONT_CACHE, ROOT } = require('./read-config.cjs');
const { writeHooks } = require('./generate/write-hooks.cjs');
const { writeRegistry } = require('./generate/write-registry.cjs');
const { writeSidecars } = require('./generate/write-sidecars.cjs');
const { writeExamples } = require('./generate/write-examples.cjs');
const { writeRenderHelps } = require('./generate/write-render-helps.cjs');
const { writeLayoutData } = require('./generate/write-layout.cjs');
const { syncFolder } = require('./generate/write-if-changed.cjs');
const { selfHostFonts } = require('./fonts/self-host-fonts.cjs');
const { setUpHome, linkModules, stepProgram } = require('./workspace/home-workspace.cjs');

/** The generate steps write here first; only changed files then go into the generated folder. */
const STEP_OUTPUT = path.join(HOME, '.cache/generate-steps');

/**
 * The preview builds with the library's own Angular, esbuild and TypeScript: node_modules of the
 * preview workspace is a link to the node_modules that has @angular/core, from the library root up.
 */
function linkLibraryModules(config) {
  linkModules({ dir: HOME }, config.libraryRoot);
}

/** The library's own code-generation steps, with {library} and {generated} in the arguments. */
function runGenerateSteps(config, { isQuiet = false } = {}) {
  fs.rmSync(STEP_OUTPUT, { recursive: true, force: true });
  fs.mkdirSync(STEP_OUTPUT, { recursive: true });
  for (const step of config.generate) {
    if (!isQuiet) console.log(`prepare-build: ${step.what || step.run}`);
    const args = step.args.map((arg) => arg.replace('{library}', config.libraryRoot).replace('{generated}', STEP_OUTPUT));
    execFileSync(stepProgram(config, step), args, { stdio: isQuiet ? 'ignore' : 'inherit', cwd: HOME });
  }
  syncFolder(STEP_OUTPUT, GENERATED, { removeStale: false });
}

/**
 * The docs file of an entry, as the error card names it: the file that exists for its class, else
 * `<sidecars folder>/<class name in kebab case>.docs.json`. Relative to the neo-docs folder.
 */
function docsFileFinder(config) {
  const folder = config.sidecars;
  const known = new Map();
  if (folder && fs.existsSync(folder)) {
    fs.readdirSync(folder).filter((name) => name.endsWith('.docs.json')).sort().forEach((name) => {
      try { known.set(JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8')).component, name); } catch { /* check-docs reports it */ }
    });
  }
  const stemOf = (className) => className.replace(/(Component|Directive)$/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return (entry) => (folder ? path.relative(ROOT, path.join(folder, known.get(entry.className) || `${stemOf(entry.className)}.docs.json`)) : '');
}

/** The inputs that follow the library data: registry, render helps, sidecar data, example components, saved layout. */
function writeDataInputs(config) {
  writeRegistry(config.data, `${GENERATED}/registry-entries.ts`, config.sourceDir, docsFileFinder(config));
  writeRenderHelps({ dataFile: config.data, outFile: `${GENERATED}/render-helps.ts`, sourceDir: config.sourceDir, importName: config.importName });
  const sidecars = config.sidecarData ? writeSidecars(config.sidecars, config.sidecarData, config.canvas) : 0;
  const examples = writeExamples({ dataFile: config.data, folder: `${GENERATED}/examples`, allowNetwork: config.network });
  if (config.layoutData) writeLayoutData(config.layout, config.layoutData);
  return { sidecars, examples };
}

/**
 * After a library or docs change (dev): the generate steps and the data inputs. No fonts, no hooks.
 * `isGenerated: false` (no changed file in the library) skips the generate steps: they read only the library.
 */
function refreshLibraryData(config, { isGenerated = true } = {}) {
  if (isGenerated) runGenerateSteps(config, { isQuiet: true });
  return writeDataInputs(config);
}

/** `neo-docs dev --shell-only`: only the data files of the shell (sidecars, layout). No preview inputs. */
function refreshShellData(config) {
  if (config.sidecarData) writeSidecars(config.sidecars, config.sidecarData, config.canvas);
  if (config.layoutData) writeLayoutData(config.layout, config.layoutData);
}

/** Everything. `overrides` replace config values (the build writes its data to its own folder). */
async function prepare(overrides = {}) {
  const config = { ...readConfig(), ...overrides };
  setUpHome(HOME);
  linkLibraryModules(config);
  fs.mkdirSync(GENERATED, { recursive: true });
  runGenerateSteps(config);
  const fonts = await selfHostFonts(config.fonts, { cacheDir: FONT_CACHE, outDir: path.join(GENERATED, 'fonts') });
  writeHooks(config, fonts);
  const { sidecars, examples } = writeDataInputs(config);
  console.log(`prepare-build: config ${config.file}; ${sidecars} sidecars; ${examples} examples; ${fonts.manifest.faces.length} font faces; generated files in ${GENERATED}`);
  return config;
}

if (require.main === module) prepare().catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { prepare, refreshLibraryData, refreshShellData, linkLibraryModules, docsFileFinder, runGenerateSteps };

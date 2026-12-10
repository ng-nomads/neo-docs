/*
 * `neo-docs libraries [--json]` (docs/MULTI-LIBRARY.md 8.1): what the config documents and why. Read
 * only; no TypeScript program. It prints the source of the list (the config, angular.json,
 * project.json, the package workspaces or the ng-package.json files), each library with its slug,
 * version, root, entry points and the libraries it uses (package.json), the preview groups (libraries
 * that resolve the same @angular/core share one preview build), the skipped projects with their
 * reasons, and the config warnings. A config error stops with exit code 1 and one sentence.
 * `--changed <git ref>` prints only the slugs of the libraries that changed (changed-libraries.cjs).
 */
const fs = require('fs');
const path = require('path');
const { readLibraryPlan } = require('../../config/library-plan.cjs');
const { previewGroups } = require('../../../../preview/tools/profiles/preview-groups.cjs');
const { changedLibraries, gitChangedFiles } = require('./changed-libraries.cjs');

const toPosix = (file) => file.split(path.sep).join('/');

/** The plan as plain JSON for tools (`--json`). */
function planJson(plan, workspaceRoot) {
  return {
    form: plan.form,
    workspaceRoot,
    detectedFrom: plan.detectedFrom,
    libraries: plan.libraries.map((library) => ({
      slug: library.slug,
      name: library.name,
      version: library.version,
      title: library.title,
      root: library.root,
      sourceDir: toPosix(path.relative(workspaceRoot, library.sourceDir)),
      entryPoints: library.entryPoints.map((entryPoint) => ({ importPath: entryPoint.importPath, entryFile: toPosix(path.relative(workspaceRoot, entryPoint.entryFile)) })),
      dependsOn: library.dependsOn,
      ...(library.selectorPrefix ? { selectorPrefix: library.selectorPrefix } : {}),
    })),
    previewGroups: previewGroups(plan.libraries, { modulesRoot: plan.modulesRoot }).map((group) => ({ name: group.name, angularCore: group.angularCore ? toPosix(path.relative(workspaceRoot, group.angularCore)) : null, version: group.version, libraries: group.libraries })),
    skipped: plan.skipped,
    warnings: plan.warnings,
  };
}

const SOURCE_WORDS = {
  config: 'the config ("library" key, one library)',
  'angular.json': 'angular.json (projects with projectType "library" and an ng-package.json)',
  'project.json': 'Nx project.json files (projects with projectType "library" and an ng-package.json)',
  'package.json workspaces': 'package.json "workspaces" (packages with an ng-package.json)',
  'pnpm-workspace.yaml': 'pnpm-workspace.yaml (packages with an ng-package.json)',
  'ng-package.json': 'the ng-package.json files of the workspace (no workspace file names a library)',
};

/** The text report. */
function planLines(json) {
  const lines = [`Workspace: ${json.workspaceRoot}`, `Found from: ${SOURCE_WORDS[json.detectedFrom] || json.detectedFrom}`, ''];
  json.libraries.forEach((library, index) => {
    lines.push(`${library.slug}  ${library.name}@${library.version}${index === 0 ? '  (default library)' : ''}`);
    lines.push(`  root: ${library.root || '.'}   source: ${library.sourceDir}${library.selectorPrefix ? `   prefix: ${library.selectorPrefix}` : ''}`);
    library.entryPoints.forEach((entryPoint) => lines.push(`  entry point ${entryPoint.importPath} -> ${entryPoint.entryFile}`));
    if (library.dependsOn.length) lines.push(`  uses: ${library.dependsOn.join(', ')}`);
  });
  lines.push('', 'Preview groups (one preview build per @angular/core, or `preview.split`):');
  json.previewGroups.forEach((group) => lines.push(`  preview/${group.name ? `${group.name}/` : ''}: ${group.libraries.join(', ')} (@angular/core ${group.version || 'not installed'})`));
  if (json.skipped.length) lines.push('', 'Skipped:', ...json.skipped.map((skipped) => `  ${skipped.root}: ${skipped.reason}`));
  if (json.warnings.length) lines.push('', 'Warnings:', ...json.warnings.map((warning) => `  ${warning}`));
  return lines;
}

/** `--changed <ref>`: the slugs of the changed libraries and of the libraries that use them, one per line. */
function changedLines(plan, configFile, ref) {
  const files = gitChangedFiles(plan.workspaceRoot, ref);
  return changedLibraries(files, plan.libraries, { configFile: toPosix(path.relative(plan.workspaceRoot, configFile)) });
}

/**
 * @param configFile the config file (absolute)
 * @param options.isJson print JSON
 * @param options.changedSince a git ref: print only the slugs of the libraries that changed since it
 * @returns {number} the exit code
 */
function printLibraries(configFile, { isJson = false, changedSince = null } = {}) {
  try {
    const raw = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    const plan = readLibraryPlan(raw, { configFile });
    if (changedSince) {
      console.log(changedLines(plan, configFile, changedSince).join('\n'));
      return 0;
    }
    const json = planJson(plan, plan.workspaceRoot);
    console.log(isJson ? JSON.stringify(json, null, 2) : planLines(json).join('\n'));
    return 0;
  } catch (error) {
    console.error(`neo-docs libraries: ${error.message}`);
    return 1;
  }
}

module.exports = { printLibraries, planJson };

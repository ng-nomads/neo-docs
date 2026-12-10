/**
 * One lint run, and its results into the quality cache (lint.json).
 * - Full (changedFiles null): every file of the lint patterns. The ESLint cache (under
 *   neo-docs/.cache) makes a full run after the first one fast: it re-lints changed files only.
 * - Delta: only the changed .ts and .html files that the lint patterns hold. A removed file
 *   drops its results.
 * Each file result keeps the hash of the content that was linted.
 */
const fs = require('fs');
const path = require('path');
const { globToRegExp } = require('../../extract/select/component-filter.cjs');
const { expandCommand, runCommand } = require('../run/run-command.cjs');
const { hashFile, toPosix } = require('../run/library-paths.cjs');
const { readLintResults } = require('./lint-results.cjs');

const LINT_FILE = /\.(ts|html)$/;

/** The changed files that the lint patterns hold, split into present and removed (library-relative). */
function selectLintFiles(changedFiles, { libraryRoot, patterns }) {
  const matchers = patterns.map(globToRegExp);
  const present = [];
  const removed = [];
  changedFiles.forEach((file) => {
    const relative = toPosix(path.relative(libraryRoot, file));
    if (!LINT_FILE.test(file) || !matchers.some((matcher) => matcher.test(relative))) return;
    (fs.existsSync(file) ? present : removed).push(relative);
  });
  return { present: present.sort(), removed: removed.sort() };
}

async function lintWithCommand(runner, targets, context) {
  const output = path.join(context.store.folder, 'lint-report.json');
  fs.rmSync(output, { force: true });
  const run = await runCommand(expandCommand(runner.command, { files: targets, output }), { cwd: context.libraryRoot });
  if (!fs.existsSync(output)) throw new Error(`the lint command wrote no report (exit code ${run.code}): ${run.log.trim().split('\n').slice(-3).join(' / ')}`);
  return JSON.parse(fs.readFileSync(output, 'utf8'));
}

/**
 * @param context { runner, worker, store, paths, libraryRoot }
 * @param changedFiles absolute paths, or null for a full run
 * @returns null when nothing needs a lint, else { isFull, files, errors, warnings, ms }
 */
async function runLintStep(context, changedFiles) {
  const { runner, store, libraryRoot } = context;
  const isFull = !changedFiles;
  const selection = isFull ? { present: runner.fullTargets, removed: [] } : selectLintFiles(changedFiles, { libraryRoot, patterns: runner.patterns });
  if (!selection.present.length && !selection.removed.length) return null;
  const started = Date.now();
  const raw = !selection.present.length ? [] : runner.kind === 'command'
    ? await lintWithCommand(runner, selection.present, context)
    : await context.worker.lint(selection.present);
  const linted = readLintResults(raw, context.paths);
  const saved = isFull ? {} : { ...((store.read('lint') || {}).files || {}) };
  selection.removed.forEach((file) => delete saved[file]);
  Object.entries(linted).forEach(([file, result]) => { saved[file] = { hash: hashFile(path.join(libraryRoot, file)), ...result }; });
  store.write('lint', { files: saved });
  const results = Object.values(linted);
  return {
    isFull,
    files: results.length,
    errors: results.reduce((sum, result) => sum + result.errors, 0),
    warnings: results.reduce((sum, result) => sum + result.warnings, 0),
    ms: Date.now() - started,
  };
}

module.exports = { runLintStep, selectLintFiles };

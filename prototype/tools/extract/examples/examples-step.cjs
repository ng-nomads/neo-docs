/*
 * The examples step of the extractor, in two parts around extractLibrary():
 *   1. readExampleDocs()  finds and reads the examples files (before: front-matter feeds the anatomy);
 *   2. finishExamples()   resolves imports, links entries, seeds samples, picks variant axes, lints.
 * Used by main.cjs (writes library.json) and check-docs.cjs (prints the problems). No AI, no network.
 */
const path = require('path');
const { findExampleFiles } = require('./markdown/find-example-files.cjs');
const { readExampleFile } = require('./markdown/read-example-file.cjs');
const { buildExamples } = require('./assemble/build-examples.cjs');
const { linkExamples } = require('./assemble/link-examples.cjs');
const { lintExamples } = require('./assemble/lint-examples.cjs');
const { requireTool } = require('../../install/load-module.cjs');

/** The path to print: relative to the working folder, or absolute when that is shorter. */
function shortPath(filePath) {
  const relative = path.relative(process.cwd(), filePath);
  return relative.length < filePath.length ? relative : filePath;
}

function readExampleDocs({ repoRoot, configDir, config, libraryDir }) {
  const { parse } = requireTool('yaml', repoRoot);
  const files = findExampleFiles({ configDir, config, libraryDir });
  return files.map((filePath) => readExampleFile(filePath, shortPath(filePath), parse));
}

/**
 * @param extracted  the result of extractLibrary (entries, pipes, context, exports)
 * @param options    { repoRoot, packageName, docFiles, sidecars, docsConfig, renderMarkdown, scopeEntries }
 *   scopeEntries: public entries of the libraries this one depends on (docs/MULTI-LIBRARY.md 5.5); optional
 * Returns { examples, patterns, pipes, problems } and sets the example fields on the entries.
 */
function finishExamples(extracted, options) {
  const { entries, pipes, context, exports } = extracted;
  const library = {
    packageName: options.packageName,
    exports: [...exports, ...(options.scopeExports || [])],
    hiddenClasses: new Set([...entries, ...pipes].filter((item) => !item.isPublic).map((item) => item.className)),
  };
  const tools = { repoRoot: options.repoRoot, typescript: context.typescript, entries, pipes, library, renderMarkdown: options.renderMarkdown, scopeEntries: options.scopeEntries || [] };
  const built = buildExamples(tools, options.docFiles);
  const linked = linkExamples({ compiler: built.compiler, index: built.index, sidecars: options.sidecars, docsConfig: options.docsConfig },
    { records: built.records, built: built.built, entries, docFiles: options.docFiles });
  const lintInput = built.records.map((record) => ({
    ...record,
    ownerEntryId: record.owner.entryId,
    root: (built.built.get(record.id) || {}).root || null,
  }));
  const warnings = lintExamples(lintInput, new Map(entries.map((entry) => [entry.id, entry])));
  const problems = [...built.problems, ...linked.problems, ...warnings]
    .sort((first, second) => first.file.localeCompare(second.file) || first.line - second.line);
  return { examples: built.records, patterns: linked.patterns, pipes, problems };
}

/** `file:line: level: message` */
const formatProblem = (problem) => `${problem.file}:${problem.line}: ${problem.level}: ${problem.message}`;

module.exports = { readExampleDocs, finishExamples, formatProblem };

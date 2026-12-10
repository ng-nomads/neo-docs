#!/usr/bin/env node
/**
 * `neo-docs check` (prototype). Reads the library and the examples files, resolves every example,
 * and prints the problems as `file:line: level: message`. Fully local: no AI, no network.
 *
 * Checks: md example syntax, front-matter, unknown selectors, pipes and identifiers, classes that
 * are not exported, a static attribute on a boolean input with no booleanAttribute, the lint
 * warnings (no description, more than 6 examples, an example that only flips one input the variant
 * grid shows), and the compile of every generated example component with strict and
 * strictTemplates (compile-check/compile-examples.cjs), mapped back to md file:line.
 *
 * With more than one library (docs/MULTI-LIBRARY.md) every library is checked, and the library plan
 * warnings (an include pattern that matches nothing) and the site warnings (one selector in two
 * libraries) are warnings on the config file.
 *
 * `--library <slug or package>` (repeatable) checks only those libraries. With more than one library, a
 * line per library gives its counts before the total line.
 *
 * Usage: node prototype/tools/checks/check-docs.cjs [repoRoot] [libraryDir] [configFile] [--no-compile] [--library <slug>]...
 * Exit code 1 when there is an error. Warnings do not fail the check.
 */
const { runExtract } = require('../extract/run-extract.cjs');
const { formatProblem } = require('../extract/examples/examples-step.cjs');
const { compileExamples } = require('./compile-check/compile-examples.cjs');
const { libraryArguments } = require('../config/library-filter.cjs');

const options = process.argv.slice(2);
const isCompiled = !options.includes('--no-compile');
const libraries = libraryArguments(options);
const positional = options.filter((value, index) => value !== '--no-compile' && !value.startsWith('--library') && options[index - 1] !== '--library');
const [repoRoot, libraryDir, configFile] = positional.map((value) => value || undefined);
const result = runExtract({ repoRoot, libraryDir, configFile, libraries: libraries.length ? libraries : undefined });
const usedConfig = result.configFile || configFile || require('../../../preview/tools/read-config.cjs').configFile();
/** One result per library: today's result, or each library of a site run. */
const results = result.site ? result.site.libraries.map((library) => library.result) : [result];
const plan = result.site ? result.site.plan : result.plan;
/** A `components`, `groups`, `guides` or `libraries` problem, and a site warning, is a warning on the config file. */
const configMessages = [
  ...((plan && plan.warnings) || []),
  ...results.flatMap((one) => one.gaps).filter((gap) => /^(components|groups|guides):/.test(gap)),
  ...(result.site ? [...result.site.gaps.filter((gap) => /^guides:/.test(gap)), ...result.site.diagnostics.map((diagnostic) => diagnostic.message)] : []),
];
const configProblems = configMessages.map((message) => ({ file: usedConfig, line: 1, level: 'warning', message }));
const resolveProblems = results.flatMap((one) => one.examples.problems);
const hasResolveErrors = resolveProblems.some((problem) => problem.level === 'error');
const compiledByLibrary = results.map((one) => (isCompiled && !hasResolveErrors ? compileExamples({ name: one.packageJson.name, examples: one.examples.examples }).problems : []));
const compiled = compiledByLibrary.flat();
const problems = [...configProblems, ...resolveProblems, ...compiled];
const errors = problems.filter((problem) => problem.level === 'error');
const warnings = problems.filter((problem) => problem.level === 'warning');
problems.forEach((problem) => console.log(formatProblem(problem)));
if (isCompiled && hasResolveErrors) console.log('neo-docs check: the compile step is skipped until the errors above are fixed.');
const count = (key) => results.reduce((sum, one) => sum + one.examples[key].length, 0);
if (result.site) {
  results.forEach((one, index) => {
    const own = [...one.examples.problems, ...compiledByLibrary[index]];
    const levelCount = (level) => own.filter((problem) => problem.level === level).length;
    console.log(`library ${result.site.libraries[index].library.slug}: ${one.examples.examples.length} examples, ${levelCount('error')} errors, ${levelCount('warning')} warnings`);
  });
}
console.log(`neo-docs check: ${count('examples')} examples, ${count('patterns')} pattern pages, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);

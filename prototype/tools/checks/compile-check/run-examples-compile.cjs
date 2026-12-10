#!/usr/bin/env node
/**
 * Live-checks suite: every example compiles with strict and strictTemplates (compile-examples.cjs).
 * Prints PASS or FAIL per example, with md file:line for each error.
 * Usage: node prototype/tools/checks/compile-check/run-examples-compile.cjs
 */
const { compileExamples } = require('./compile-examples.cjs');
const { readConfig } = require('../../../../preview/tools/read-config.cjs');

const library = require(readConfig().data);
const { problems, failed, total, libraryErrors } = compileExamples(library);
(library.examples || []).forEach((example) => {
  const own = problems.filter((problem) => problem.exampleId === example.id);
  console.log(`${own.length ? 'FAIL' : 'PASS'}  example ${example.id} compiles${own.length ? `  (${own.map((problem) => `${problem.file}:${problem.line}: ${problem.message}`).join('; ')})` : ''}`);
});
console.log(`errors in library files (not counted): ${libraryErrors}`);
console.log(`${total - failed.size}/${total} checks passed`);
process.exitCode = failed.size ? 1 : 0;

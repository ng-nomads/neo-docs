/*
 * Loads `@angular/compiler` from the library repo, so the template parser and the selector matcher are
 * the ones that build the library. The package is ESM only; Node 22.12+ loads it with `require()`
 * (require(esm)), which keeps the extractor synchronous. Only this file and read-template-usage.cjs
 * touch the compiler exports, because they have no public API promise (PLAN.md 2.4).
 */
const fs = require('fs');
const path = require('path');
const { projectPackageFolder } = require('../../../install/load-module.cjs');

const cache = new Map();

function loadAngularCompiler(repoRoot) {
  if (cache.has(repoRoot)) return cache.get(repoRoot);
  const packageDir = projectPackageFolder('@angular/compiler', repoRoot);
  const packageJson = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8'));
  const exported = packageJson.exports && packageJson.exports['.'];
  const main = (exported && (exported.default || exported.import)) || packageJson.module || packageJson.main;
  const compiler = require(path.join(packageDir, main));
  const needed = ['parseTemplate', 'SelectorMatcher', 'CssSelector', 'createCssSelectorFromNode', 'CombinedRecursiveAstVisitor', 'DomElementSchemaRegistry'];
  const missing = needed.filter((name) => !compiler[name]);
  if (missing.length) throw new Error(`@angular/compiler ${packageJson.version} has no ${missing.join(', ')}; this Angular version needs a new adapter`);
  const loaded = { compiler, version: packageJson.version };
  cache.set(repoRoot, loaded);
  return loaded;
}

module.exports = { loadAngularCompiler };

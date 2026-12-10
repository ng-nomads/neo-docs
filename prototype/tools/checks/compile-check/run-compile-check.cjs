#!/usr/bin/env node
/**
 * Compile gate for the code viewer (PLAN C8). Generates every snippet in two states and compiles them
 * with the Angular compiler (ngc API), strictTemplates on, against the library source.
 * Exit code 1 when a snippet fails.
 *
 * Usage: node prototype/tools/checks/compile-check/run-compile-check.cjs [--strict] [--out <folder>] [--keep]
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { generateSnippets } = require('./generate-snippets.cjs');
const { readDiagnostics } = require('./read-diagnostics.cjs');

const { readConfig, CACHE } = require('../../../../preview/tools/read-config.cjs');

const CONFIG = readConfig();
/** Every entry point of every library to its source file (`@x/y/icons` too), from the library plan. */
const entryPointPaths = () => Object.fromEntries(CONFIG.libraryPlan().libraries.flatMap((library) => library.entryPoints).map((entryPoint) => [entryPoint.importPath, [entryPoint.entryFile]]));
const REPO = CONFIG.libraryRoot;
const LIBRARY_DIR = CONFIG.sourceDir;
const ENTRY_FILE = CONFIG.entryFile;
const argumentsList = process.argv.slice(2);
const isStrict = argumentsList.includes('--strict');
const outIndex = argumentsList.indexOf('--out');
const OUT = outIndex >= 0 ? path.resolve(argumentsList[outIndex + 1]) : path.join(CACHE, 'compile-snippets');

function writeProject(snippets, packageName) {
  fs.rmSync(path.join(OUT, 'snippets'), { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'snippets'), { recursive: true });
  snippets.forEach((snippet) => fs.writeFileSync(path.join(OUT, 'snippets', `${snippet.entry.id}--${snippet.state}.ts`), snippet.code));
  const modules = path.join(OUT, 'node_modules');
  if (!fs.existsSync(modules)) fs.symlinkSync(path.join(REPO, 'node_modules'), modules);
  const tsconfig = {
    compilerOptions: {
      target: 'ES2022', module: 'es2020', moduleResolution: 'bundler', experimentalDecorators: true,
      useDefineForClassFields: false, skipLibCheck: true, strict: isStrict, noEmit: true, types: [], pretty: false,
      paths: { ...entryPointPaths(), [packageName]: [ENTRY_FILE] },
    },
    include: ['snippets/*.ts'],
    angularCompilerOptions: { strictTemplates: true, strictInjectionParameters: true },
  };
  fs.writeFileSync(path.join(OUT, 'tsconfig.json'), JSON.stringify(tsconfig, null, 1));
}

function printReport(snippets, diagnostics) {
  const failed = (state) => snippets.filter((snippet) => snippet.state === state && diagnostics.bySnippet.has(`${snippet.entry.id}--${snippet.state}`));
  const total = snippets.filter((snippet) => snippet.state === 'default').length;
  for (const [name, errors] of diagnostics.bySnippet) console.log(`FAIL ${name}\n  ${errors.slice(0, 4).join('\n  ')}`);
  console.log(`\nsettings: strictTemplates, strict ${isStrict ? 'on' : 'off'}`);
  console.log(`default state: ${failed('default').length} of ${total} snippets fail`);
  console.log(`changed state: ${failed('changed').length} of ${total} snippets fail`);
  console.log(`escape check (backtick, \${, backslash in content): ${failed('escape').length ? 'fails' : 'passes'}`);
  console.log(`errors in library files (not counted): ${diagnostics.outsideSnippets.length}`);
  diagnostics.outsideSnippets.slice(0, 5).forEach((line) => console.log(`  ${line}`));
  const internal = snippets.filter((snippet) => snippet.state === 'default' && !snippet.entry.isPublic);
  console.log(`not exported from the package (library issue; compiled through a file import): ${internal.length}`);
  internal.forEach((snippet) => console.log(`  - ${snippet.entry.className} (${snippet.entry.path})`));
  return failed('default').length + failed('changed').length + failed('escape').length;
}

const library = JSON.parse(fs.readFileSync(CONFIG.data, 'utf8'));
const snippets = generateSnippets(LIBRARY_DIR);
writeProject(snippets, library.name);
const compilerCli = path.join(REPO, 'node_modules/@angular/compiler-cli');
const result = spawnSync(process.execPath, [path.join(__dirname, 'compile-snippets.mjs'), compilerCli, path.join(OUT, 'tsconfig.json')], { cwd: OUT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
fs.writeFileSync(path.join(OUT, 'errors.json'), result.stdout || '[]');
if (result.status !== 0) {
  console.error(result.stderr);
  process.exit(2);
}
const failures = printReport(snippets, readDiagnostics(JSON.parse(result.stdout)));
process.exit(failures ? 1 : 0);

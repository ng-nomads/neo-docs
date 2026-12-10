/*
 * Compiles every example component (library.json `examples[].code`, the same files the preview
 * builds) with the Angular compiler, strict and strictTemplates on, against the library source.
 * Each error is mapped back to its md file and line through `codeLines`. Fully local.
 * Used by run-examples-compile.cjs (the live-checks suite) and check-docs.cjs.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { readConfig, CACHE } = require('../../../../preview/tools/read-config.cjs');
const { angularModulesOf, projectPackageFolder } = require('../../install/load-module.cjs');

const CONFIG = readConfig();
/** Every entry point of every library to its source file (`@x/y/icons` too), from the library plan. */
const entryPointPaths = () => Object.fromEntries(CONFIG.libraryPlan().libraries.flatMap((library) => library.entryPoints).map((entryPoint) => [entryPoint.importPath, [entryPoint.entryFile]]));
const REPO = CONFIG.libraryRoot;
const ENTRY_FILE = CONFIG.entryFile;
const OUT = path.join(CACHE, 'compile-examples');

function writeProject(examples, packageName) {
  fs.rmSync(path.join(OUT, 'examples'), { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'examples'), { recursive: true });
  const files = examples.map((example) => {
    if (example.kind === 'file') return example.sourcePath;
    const file = path.join(OUT, 'examples', `${example.id}.ts`);
    fs.writeFileSync(file, example.code);
    return file;
  });
  const modules = path.join(OUT, 'node_modules');
  if (!fs.existsSync(modules)) fs.symlinkSync(angularModulesOf(REPO), modules);
  const tsconfig = {
    compilerOptions: {
      target: 'ES2022', module: 'es2020', moduleResolution: 'bundler', experimentalDecorators: true,
      useDefineForClassFields: false, skipLibCheck: true, strict: true, noEmit: true, types: [], pretty: false,
      paths: { ...entryPointPaths(), [packageName]: [ENTRY_FILE] },
    },
    files,
    angularCompilerOptions: { strictTemplates: true, strictInjectionParameters: true },
  };
  fs.writeFileSync(path.join(OUT, 'tsconfig.json'), JSON.stringify(tsconfig, null, 1));
  return files;
}

/** An error in a generated file -> the md file and line it came from. */
function mapError(error, byFile) {
  const example = byFile.get(path.resolve(error.file));
  if (!example) return null;
  if (example.kind === 'file') return { example, file: example.sourceFile, line: error.line };
  const line = (example.codeLines && example.codeLines[error.line - 1]) || example.line;
  return { example, file: example.file, line };
}

/**
 * Returns { problems: [{ level, file, line, message, exampleId }], failed: Set(id), total, libraryErrors }.
 * `library` is the parsed library.json.
 */
function compileExamples(library) {
  const examples = library.examples || [];
  if (!examples.length) return { problems: [], failed: new Set(), total: 0, libraryErrors: 0 };
  const files = writeProject(examples, library.name);
  const byFile = new Map(files.map((file, at) => [path.resolve(file), examples[at]]));
  const compilerCli = projectPackageFolder('@angular/compiler-cli', REPO);
  const result = spawnSync(process.execPath, [path.join(__dirname, 'compile-snippets.mjs'), compilerCli, path.join(OUT, 'tsconfig.json')], { cwd: OUT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`compile-examples: the compiler did not run.\n${result.stderr}`);
  const errors = JSON.parse(result.stdout || '[]');
  const problems = [];
  let libraryErrors = 0;
  errors.forEach((error) => {
    const mapped = mapError(error, byFile);
    if (!mapped) { libraryErrors += 1; return; }
    problems.push({ level: 'error', file: mapped.file, line: mapped.line, message: `${error.code} ${error.message.split('\n')[0]}`, exampleId: mapped.example.id });
  });
  return { problems, failed: new Set(problems.map((problem) => problem.exampleId)), total: examples.length, libraryErrors };
}

module.exports = { compileExamples };

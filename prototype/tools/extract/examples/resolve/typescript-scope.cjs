/*
 * Finds the imports that the `ts example` blocks need, with one TypeScript program (no emit).
 *
 * Each block becomes a virtual file `class Example { <members> }`. For each name the code refers to:
 *   - declared in the block (a member, a parameter, a local)   -> nothing;
 *   - an explicit import line in the block                     -> that import (it wins);
 *   - not found, and in the symbol table                       -> import from the table;
 *   - a browser or ES global (Date, Map, document, ...)        -> nothing (a warning when the table has it too);
 *   - a library class that is not exported                     -> error "X is not exported from <pkg>";
 *   - else                                                     -> error "unknown identifier".
 * Symbol table, first one wins: CODE_PACKAGES (Angular core, forms, common, http, rxjs), then the library
 * public API: every entry point, each name with its own import path (`acmeIconRpa` -> `<package>/icons`).
 */
const path = require('path');
const { CODE_PACKAGES } = require('./built-in-table.cjs');
const { sharedSourceCache } = require('../../session/source-cache.cjs');
const { splitImports, isReferenceName, readMemberValues } = require('./read-typescript-names.cjs');

const CLASS_HEADER = 'export class NeoExampleMembers {\n';

function createProgram(typescript, repoRoot, virtualFiles) {
  const options = {
    target: typescript.ScriptTarget.ES2022, module: typescript.ModuleKind.ES2022, moduleResolution: typescript.ModuleResolutionKind.Bundler,
    strict: true, noEmit: true, skipLibCheck: true, experimentalDecorators: true, types: [],
  };
  // Package .d.ts files come from the cache of the library program (session/source-cache.cjs).
  const host = sharedSourceCache(typescript).createHost(options, true);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, version) => (virtualFiles.has(fileName)
    ? typescript.createSourceFile(fileName, virtualFiles.get(fileName), version, true)
    : read(fileName, version));
  const exists = host.fileExists.bind(host);
  host.fileExists = (fileName) => virtualFiles.has(fileName) || exists(fileName);
  return typescript.createProgram([...virtualFiles.keys()], options, host);
}

/** Name -> module, from the exports of each package in CODE_PACKAGES. */
function readPackageExports(typescript, checker, symbolsFile) {
  const table = new Map();
  symbolsFile.statements.filter(typescript.isImportDeclaration).forEach((statement) => {
    const moduleSymbol = checker.getSymbolAtLocation(statement.moduleSpecifier);
    if (!moduleSymbol) return;
    checker.getExportsOfModule(moduleSymbol).forEach((symbol) => {
      if (!symbol.name.startsWith('ɵ') && !table.has(symbol.name)) table.set(symbol.name, statement.moduleSpecifier.text);
    });
  });
  return table;
}

function findClass(typescript, file) {
  return file.statements.find(typescript.isClassDeclaration);
}

/**
 * @param library  { packageName, exports: [{ name, importFrom }], hiddenClasses: Set<string> }
 * @param sources  [{ key, text, line (md line of the first block line), label }]
 * Returns Map key -> { imports: Map(name -> module), explicit: Map(name -> module), memberValues: Map, problems }.
 */
function analyzeCode(typescript, repoRoot, library, sources) {
  const folder = path.join(repoRoot, '__neo_examples__');
  const symbolsPath = path.join(folder, 'symbols.ts');
  const virtualFiles = new Map([[symbolsPath, CODE_PACKAGES.map((name, index) => `import * as p${index} from '${name}';`).join('\n')]]);
  const prepared = sources.map((source, index) => {
    const { explicit, members } = splitImports(typescript, source.text);
    const fileName = path.join(folder, `example-${index}.ts`);
    virtualFiles.set(fileName, `${CLASS_HEADER}${members}\n}\n`);
    return { ...source, explicit, fileName };
  });
  const program = createProgram(typescript, repoRoot, virtualFiles);
  const checker = program.getTypeChecker();
  const table = readPackageExports(typescript, checker, program.getSourceFile(symbolsPath));
  library.exports.forEach(({ name, importFrom }) => { if (!table.has(name)) table.set(name, importFrom); });
  const results = new Map();
  prepared.forEach((source) => {
    const file = program.getSourceFile(source.fileName);
    results.set(source.key, analyzeFile(typescript, checker, file, source, table, library, program.getSyntacticDiagnostics(file)));
  });
  return results;
}

function analyzeFile(typescript, checker, file, source, table, library, syntaxErrors) {
  const imports = new Map();
  const problems = [];
  const reported = new Set();
  const lineOf = (node) => source.line + file.getLineAndCharacterOfPosition(node.getStart(file)).line - 1;
  const report = (level, node, message) => {
    if (reported.has(message)) return;
    reported.add(message);
    problems.push({ level, file: source.label, line: lineOf(node), message });
  };
  const visit = (node) => {
    if (typescript.isIdentifier(node) && isReferenceName(typescript, node)) checkName(node);
    typescript.forEachChild(node, visit);
  };
  function checkName(node) {
    const name = node.text;
    const symbol = typescript.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
    const declarations = (symbol && symbol.declarations) || [];
    if (declarations.some((declaration) => declaration.getSourceFile() === file)) return;
    if (source.explicit.has(name)) { imports.set(name, source.explicit.get(name)); return; }
    if (declarations.length) {
      if (table.has(name)) report('warning', node, `${name} is a browser global and also exported by ${table.get(name)}; add an import line to choose`);
      return;
    }
    if (name === 'undefined') return;
    if (table.has(name)) imports.set(name, table.get(name));
    else if (library.hiddenClasses.has(name)) report('error', node, `${name} is not exported from ${library.packageName}`);
    else report('error', node, `unknown identifier "${name}": it is not declared in the example and not exported by ${[...CODE_PACKAGES, library.packageName].join(', ')}`);
  }
  syntaxErrors.forEach((diagnostic) => {
    const line = source.line + file.getLineAndCharacterOfPosition(diagnostic.start).line - 1;
    problems.push({ level: 'error', file: source.label, line, message: typescript.flattenDiagnosticMessageText(diagnostic.messageText, ' ') });
  });
  const classNode = findClass(typescript, file);
  if (classNode) classNode.members.forEach(visit);
  return { imports, explicit: source.explicit, memberValues: classNode ? readMemberValues(typescript, classNode) : new Map(), problems };
}

module.exports = { analyzeCode };

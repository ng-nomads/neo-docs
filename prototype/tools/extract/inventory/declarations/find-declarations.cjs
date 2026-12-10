/*
 * Finds the top-level declarations of every library source file (no specs, no stories, no story
 * helpers such as `x.stories-data.ts`). Each one gets a kind (classify.cjs) and its public API state.
 *
 * The config `components` rules apply only to components and directives: a class with a selector
 * that the rules drop is marked `isExcluded` (it is no inventory entity, but edges can name it).
 * A component or directive class with no selector (an abstract base) stays an entity.
 */
const path = require('path');
const { classifyClass, classifyVariable, classifyOther } = require('./classify.cjs');

const SKIPPED_FILE = /\.(spec|stories)[.-][^/\\]*$|\.d\.ts$/;

/** The winning export of a declaration (`export { A as B }` gives B; program/read-public-api.cjs), or null. */
function exportOfName(tools, nameNode) {
  const symbol = tools.checker.getSymbolAtLocation(nameNode);
  return symbol ? tools.publicApi.exportOf(symbol) : null;
}

const exportNameOf = (exported) => (exported ? exported.name : null);

/** The `selector` of `@Component` / `@Directive`, or null. */
function selectorOf(tools, classNode, kind) {
  const call = tools.syntax.findDecoratorCall(classNode, kind === 'component' ? 'Component' : 'Directive');
  const value = call && tools.syntax.readProperty(call.arguments[0], 'selector');
  return value ? tools.syntax.readString(value) : null;
}

/** One found declaration. `node` is the declaration (a VariableDeclaration for a constant). */
function makeFound(tools, { node, nameNode, kind, exported }) {
  const sourceFile = node.getSourceFile();
  return {
    node,
    nameNode,
    name: nameNode.text,
    kind,
    exported,
    exportName: exportNameOf(exported),
    isPublic: !!exported,
    path: path.relative(tools.libraryDir, sourceFile.fileName).split(path.sep).join('/'),
    /** The sub-path of the entry point that owns the file ('' for the primary; workspace/file-owner.cjs). */
    subPath: ((tools.fileOwner && tools.fileOwner.ownerOf(sourceFile.fileName)) || {}).subPath || '',
    line: sourceFile.getLineAndCharacterOfPosition(nameNode.getStart()).line + 1,
  };
}

/** Components and directives: the entry id when the config rules keep the class, else excluded. */
function addEntryLink(tools, found, keptEntries) {
  if (found.kind !== 'component' && found.kind !== 'directive') return found;
  found.selector = selectorOf(tools, found.node, found.kind);
  const entry = keptEntries.get(`${found.path}#${found.name}`);
  if (entry) found.entryId = entry.id;
  else if (found.selector) found.isExcluded = true;
  return found;
}

function readClass(tools, statement) {
  if (!statement.name) return [];
  const kind = classifyClass(tools.typescript, tools.syntax, statement);
  return [{ node: statement, nameNode: statement.name, kind, exported: exportOfName(tools, statement.name) }];
}

function readVariables(tools, statement) {
  const { typescript } = tools;
  return statement.declarationList.declarations.filter((declaration) => typescript.isIdentifier(declaration.name)).map((declaration) => {
    const exported = exportOfName(tools, declaration.name);
    const kind = classifyVariable(typescript, declaration, !!exported);
    return kind && { node: declaration, nameNode: declaration.name, kind, exported };
  }).filter(Boolean);
}

function readOther(tools, statement) {
  if (!statement.name || !tools.typescript.isIdentifier(statement.name)) return [];
  const exported = exportOfName(tools, statement.name);
  const kind = classifyOther(tools.typescript, statement, !!exported);
  return kind ? [{ node: statement, nameNode: statement.name, kind, exported }] : [];
}

function readStatement(tools, statement) {
  const { typescript } = tools;
  if (typescript.isClassDeclaration(statement)) return readClass(tools, statement);
  if (typescript.isVariableStatement(statement)) return readVariables(tools, statement);
  return readOther(tools, statement);
}

/**
 * @param tools        { typescript, checker, syntax, publicApi, libraryDir, sourceFiles }
 * @param keptEntries  Map of `path#className` -> library entry (the components the rules keep)
 * @returns the found declarations; a merged interface (two blocks, one name) is found once
 */
function findDeclarations(tools, keptEntries) {
  const seen = new Set();
  const found = [];
  for (const sourceFile of tools.sourceFiles) {
    if (SKIPPED_FILE.test(sourceFile.fileName)) continue;
    for (const statement of sourceFile.statements) {
      for (const raw of readStatement(tools, statement)) {
        const key = `${sourceFile.fileName}#${raw.kind}#${raw.nameNode.text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        found.push(addEntryLink(tools, makeFound(tools, raw), keptEntries));
      }
    }
  }
  return found;
}

module.exports = { findDeclarations };

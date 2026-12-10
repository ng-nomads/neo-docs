/*
 * Edges from the metadata of `@Component`, `@Directive` and `@NgModule`:
 *   imports         each class in `imports: [...]` (library or package; a standalone component's scope);
 *   host-directive  each directive in `hostDirectives` (also `{ directive: X, inputs: [...] }`);
 *   provides        each class or token in `providers` / `viewProviders`
 *                   (`{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => X) }` gives the token).
 * Functions such as `forwardRef` are not nodes. The imported symbols go on to the template step.
 */
const { resolveAlias } = require('../../program/read-public-api.cjs');

const METADATA_EDGES = [
  ['imports', 'imports'],
  ['hostDirectives', 'host-directive'],
  ['providers', 'provides'],
  ['viewProviders', 'provides'],
];
const DECORATORS = ['Component', 'Directive', 'NgModule'];

/** True for a name that is read as a value: not `key:` of an object, not `.name` of an access. */
function isValueName(typescript, node) {
  const parent = node.parent;
  if (typescript.isPropertyAssignment(parent) && parent.name === node) return false;
  if (typescript.isPropertyAccessExpression(parent)) return false;
  return true;
}

/** The symbols of the classes and constants named in a metadata value. Functions are left out. */
function namedSymbols(tools, valueNode) {
  const { typescript, checker } = tools;
  const symbols = [];
  const visit = (node) => {
    const isName = (typescript.isIdentifier(node) && isValueName(typescript, node)) || typescript.isPropertyAccessExpression(node);
    if (isName) {
      const symbol = checker.getSymbolAtLocation(typescript.isPropertyAccessExpression(node) ? node.name : node);
      const target = symbol && resolveAlias(typescript, checker, symbol);
      if (target && !(target.flags & typescript.SymbolFlags.Function)) symbols.push(target);
      return;
    }
    typescript.forEachChild(node, visit);
  };
  if (valueNode) visit(valueNode);
  return symbols;
}

function metadataOf(tools, classNode) {
  for (const name of DECORATORS) {
    const call = tools.syntax.findDecoratorCall(classNode, name);
    if (call) return call.arguments[0] || null;
  }
  return null;
}

/**
 * Adds the metadata edges of one class.
 * @returns the symbols of its `imports` array (for the template step)
 */
function addDecoratorEdges(context, found) {
  const { tools, resolver, edges } = context;
  const metadata = metadataOf(tools, found.node);
  if (!metadata) return [];
  let imported = [];
  for (const [key, type] of METADATA_EDGES) {
    const symbols = namedSymbols(tools, tools.syntax.readProperty(metadata, key));
    if (key === 'imports') imported = symbols;
    symbols.forEach((symbol) => {
      const target = resolver.targetOfSymbol(symbol);
      if (target) edges.add(found.id, target.id, type);
    });
  }
  return imported;
}

module.exports = { addDecoratorEdges, metadataOf };

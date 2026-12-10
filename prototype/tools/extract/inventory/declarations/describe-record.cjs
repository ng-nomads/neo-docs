/*
 * Makes the small inventory record of one found declaration: the common fields (id is set later
 * by assign-ids.cjs), the doc summary, and the essentials of its kind. Components and directives
 * keep only the selector and the entry id: the full API is in library.json `entries`.
 */
const { readInterfaceMembers, readEnumMembers, readClassMembers, signatureText, shortText } = require('./describe-members.cjs');
const { declaredTypeOf } = require('./classify.cjs');
const { exportFields } = require('../../program/export-fields.cjs');

const SUMMARY_LIMIT = 240;
const DEFINITION_LIMIT = 300;
const INITIALIZER_LIMIT = 80;

/** The first paragraph of the JSDoc, one line. */
function summaryOf(tools, node) {
  const { doc, deprecated } = tools.syntax.readDoc(node);
  const firstParagraph = doc.split(/\n\s*\n/)[0] || '';
  return { summary: shortText(firstParagraph, SUMMARY_LIMIT), deprecated };
}

/** `@Injectable({ providedIn: 'root' })` gives 'root'; null when it is not set. */
function providedInOf(tools, classNode) {
  const call = tools.syntax.findDecoratorCall(classNode, 'Injectable');
  const value = call && tools.syntax.readProperty(call.arguments[0], 'providedIn');
  return value ? tools.syntax.readString(value) : null;
}

/** `@Pipe({ name })`. */
function pipeNameOf(tools, classNode) {
  const call = tools.syntax.findDecoratorCall(classNode, 'Pipe');
  return tools.syntax.readString(call && tools.syntax.readProperty(call.arguments[0], 'name')) || null;
}

function describeClass(tools, found) {
  const { node, kind } = found;
  if (kind === 'component' || kind === 'directive') return { selector: found.selector || null, entryId: found.entryId || null };
  if (kind === 'pipe') return { pipeName: pipeNameOf(tools, node) };
  const members = readClassMembers(tools, node);
  const providedIn = providedInOf(tools, node);
  return { ...(providedIn ? { providedIn } : {}), ...(node.modifiers || []).some((modifier) => modifier.getText() === 'abstract') ? { isAbstract: true } : {}, ...members };
}

/** `new InjectionToken<T>('description')`: the value type T and the description. */
function describeToken(tools, declaration) {
  const creation = declaration.initializer;
  const typeArgument = (creation.typeArguments || [])[0];
  const description = (creation.arguments || [])[0];
  return {
    type: typeArgument ? shortText(typeArgument.getText()) : 'unknown',
    description: description && tools.typescript.isStringLiteralLike(description) ? description.text : null,
  };
}

/** A typed function constant (guard, resolver, interceptor) or a public constant or function. */
function describeVariable(tools, found) {
  const { node, kind } = found;
  if (kind === 'token') return describeToken(tools, node);
  const typeNode = declaredTypeOf(tools.typescript, node);
  if (kind === 'guard' || kind === 'resolver' || kind === 'interceptor') return { isFunctional: true, type: shortText(typeNode.getText()) };
  if (kind === 'function') return { signature: signatureText(tools, node.initializer) };
  if (typeNode) return { type: shortText(typeNode.getText()) };
  if (isLiteral(tools.typescript, node.initializer)) return { type: shortText(tools.checker.typeToString(tools.checker.getTypeAtLocation(node.name))) };
  return { initializer: shortText(node.initializer ? node.initializer.getText() : '', INITIALIZER_LIMIT) };
}

/**
 * A literal value: its type is cheap to print. A call such as `Extension.create({...})` can cost the
 * checker 100 ms or more to infer, so for it the record keeps the start of the written value.
 */
function isLiteral(typescript, initializer) {
  if (!initializer) return false;
  const expression = typescript.isAsExpression(initializer) ? initializer.expression : initializer;
  return typescript.isLiteralExpression(expression) || typescript.isObjectLiteralExpression(expression) || typescript.isArrayLiteralExpression(expression)
    || expression.kind === typescript.SyntaxKind.TrueKeyword || expression.kind === typescript.SyntaxKind.FalseKeyword;
}

function describeKind(tools, found) {
  const { typescript } = tools;
  const { node, kind } = found;
  if (typescript.isClassDeclaration(node)) return describeClass(tools, found);
  if (typescript.isVariableDeclaration(node)) return describeVariable(tools, found);
  if (kind === 'interface') return { members: readInterfaceMembers(tools, node.members) };
  if (kind === 'enum') return { members: readEnumMembers(tools, node) };
  if (kind === 'type') return { definition: shortText(node.type.getText(), DEFINITION_LIMIT) };
  if (kind === 'function') return { signature: signatureText(tools, node) };
  return {};
}

/** The record without its id. Empty optional fields are left out, so the file stays small. */
function describeRecord(tools, found) {
  const { summary, deprecated } = summaryOf(tools, found.node);
  return {
    name: found.name,
    kind: found.kind,
    isPublic: found.isPublic,
    ...exportFields(found.exported, found.subPath),
    ...(found.exportName && found.exportName !== found.name ? { exportName: found.exportName } : {}),
    path: found.path,
    line: found.line,
    ...(summary ? { summary } : {}),
    ...(deprecated ? { deprecated } : {}),
    ...describeKind(tools, found),
  };
}

module.exports = { describeRecord };

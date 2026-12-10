/*
 * Syntax helpers for the `ts example` block (class members only, optional import lines first):
 *   - splitImports: the import lines and their names, and the member text with the imports blanked;
 *   - isReferenceName: true when an identifier is a reference, not a declared or property name;
 *   - readMemberValues: member name -> literal value, for sample seeding.
 */

/** Keeps line numbers: every character except a line break becomes a space. */
const blank = (text) => text.replace(/[^\n]/g, ' ');

/**
 * Returns { explicit: Map(name -> module), members (text), problems: [{ offset, message }] }.
 * Import lines must come before the members.
 */
function splitImports(typescript, text) {
  const file = typescript.createSourceFile('imports.ts', text, typescript.ScriptTarget.Latest, true);
  const explicit = new Map();
  let members = text;
  for (const statement of file.statements) {
    if (!typescript.isImportDeclaration(statement)) break;
    const from = statement.moduleSpecifier.text;
    const clause = statement.importClause;
    if (clause && clause.name) explicit.set(clause.name.text, from);
    const bindings = clause && clause.namedBindings;
    if (bindings && typescript.isNamespaceImport(bindings)) explicit.set(bindings.name.text, from);
    if (bindings && typescript.isNamedImports(bindings)) bindings.elements.forEach((element) => explicit.set(element.name.text, from));
    const start = statement.getStart(file);
    members = members.slice(0, start) + blank(members.slice(start, statement.end)) + members.slice(statement.end);
  }
  return { explicit, members };
}

/** True when `node` (an Identifier) names something to look up, not a member or a declaration. */
function isReferenceName(typescript, node) {
  const parent = node.parent;
  if (!parent) return false;
  if (typescript.isPropertyAccessExpression(parent) && parent.name === node) return false;
  if (typescript.isQualifiedName(parent) && parent.right === node) return false;
  if (typescript.isBindingElement(parent) && parent.propertyName === node) return false;
  if (typescript.isShorthandPropertyAssignment(parent)) return true;
  if (typescript.isLabeledStatement(parent) || typescript.isBreakOrContinueStatement(parent)) return false;
  if (typescript.isPropertyAssignment(parent) && parent.name === node) return false;
  if (parent.name === node && isNamedDeclaration(typescript, parent)) return false;
  return true;
}

function isNamedDeclaration(typescript, node) {
  return typescript.isPropertyDeclaration(node) || typescript.isMethodDeclaration(node) || typescript.isParameter(node)
    || typescript.isVariableDeclaration(node) || typescript.isGetAccessor(node) || typescript.isSetAccessor(node)
    || typescript.isBindingElement(node) || typescript.isTypeParameterDeclaration(node) || typescript.isEnumMember(node)
    || typescript.isPropertySignature(node) || typescript.isMethodSignature(node) || typescript.isFunctionExpression(node)
    || typescript.isClassExpression(node) || typescript.isClassDeclaration(node) || typescript.isFunctionDeclaration(node)
    || typescript.isInterfaceDeclaration(node) || typescript.isTypeAliasDeclaration(node) || typescript.isEnumDeclaration(node);
}

/** A literal as a value: strings, numbers, booleans, null, arrays and objects of those, and `Enum.KEY`. */
function literalOf(typescript, node) {
  if (!node) return undefined;
  if (typescript.isStringLiteral(node) || typescript.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (typescript.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === typescript.SyntaxKind.TrueKeyword) return true;
  if (node.kind === typescript.SyntaxKind.FalseKeyword) return false;
  if (node.kind === typescript.SyntaxKind.NullKeyword) return null;
  if (typescript.isPrefixUnaryExpression(node) && node.operator === typescript.SyntaxKind.MinusToken && typescript.isNumericLiteral(node.operand)) return -Number(node.operand.text);
  if (typescript.isAsExpression(node) || typescript.isParenthesizedExpression(node)) return literalOf(typescript, node.expression);
  if (typescript.isPropertyAccessExpression(node) && typescript.isIdentifier(node.expression)) return { enumRef: node.expression.text, key: node.name.text };
  if (typescript.isArrayLiteralExpression(node)) {
    const values = node.elements.map((element) => literalOf(typescript, element));
    return values.includes(undefined) ? undefined : values;
  }
  if (typescript.isObjectLiteralExpression(node)) {
    const result = {};
    for (const property of node.properties) {
      if (!typescript.isPropertyAssignment(property) || typescript.isComputedPropertyName(property.name)) return undefined;
      const value = literalOf(typescript, property.initializer);
      if (value === undefined) return undefined;
      result[property.name.text] = value;
    }
    return result;
  }
  return undefined;
}

/** Member name -> literal value, for the members that are set to a literal. */
function readMemberValues(typescript, classNode) {
  const values = new Map();
  classNode.members.forEach((member) => {
    if (!typescript.isPropertyDeclaration(member) || !member.name || !typescript.isIdentifier(member.name)) return;
    const value = literalOf(typescript, member.initializer);
    if (value !== undefined) values.set(member.name.text, value);
  });
  return values;
}

module.exports = { splitImports, isReferenceName, readMemberValues, literalOf };

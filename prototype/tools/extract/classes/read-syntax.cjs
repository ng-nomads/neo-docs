/* Small readers for decorators, object literals and JSDoc. Public TypeScript API only. */

function readDecorators(typescript, node) {
  return (typescript.canHaveDecorators(node) && typescript.getDecorators(node)) || [];
}

/** The call expression of `@name(...)` on `node`, or null. */
function findDecoratorCall(typescript, node, name) {
  for (const decorator of readDecorators(typescript, node)) {
    const call = decorator.expression;
    if (typescript.isCallExpression(call) && typescript.isIdentifier(call.expression) && call.expression.text === name) return call;
  }
  return null;
}

/** The value node of `key` in an object literal, or undefined. */
function readProperty(typescript, objectLiteral, key) {
  if (!objectLiteral || !typescript.isObjectLiteralExpression(objectLiteral)) return undefined;
  const property = objectLiteral.properties.find((candidate) => candidate.name && candidate.name.getText() === key);
  return property && typescript.isPropertyAssignment(property) ? property.initializer : undefined;
}

function readString(typescript, expression) {
  if (!expression) return undefined;
  if (typescript.isStringLiteralLike(expression)) return expression.text;
  return expression.getText();
}

function isTrue(typescript, expression) {
  return !!expression && expression.kind === typescript.SyntaxKind.TrueKeyword;
}

function readBinding(typescript, element) {
  if (typescript.isStringLiteralLike(element)) {
    const [property, alias] = element.text.split(':').map((part) => part.trim());
    return { property, name: alias || property, required: false };
  }
  const property = readString(typescript, readProperty(typescript, element, 'name'));
  const alias = readString(typescript, readProperty(typescript, element, 'alias'));
  return {
    property,
    name: alias || property,
    required: isTrue(typescript, readProperty(typescript, element, 'required')),
    transformNode: readProperty(typescript, element, 'transform'),
  };
}

/**
 * Reads `inputs: [...]` or `outputs: [...]` entries.
 * String form `'property: alias'`; object form `{ name, alias, required, transform }`.
 */
function readBindingList(typescript, arrayLiteral) {
  if (!arrayLiteral || !typescript.isArrayLiteralExpression(arrayLiteral)) return [];
  return arrayLiteral.elements.map((element) => readBinding(typescript, element)).filter((binding) => binding.property);
}

/** The JSDoc text and the deprecated flag of a node. */
function readDoc(typescript, node) {
  const comments = typescript.getJSDocCommentsAndTags(node).filter((part) => typescript.isJSDoc(part));
  const doc = comments.map((comment) => typescript.getTextOfJSDocComment(comment.comment) || '').join('\n').trim();
  return { doc, deprecated: !!typescript.getJSDocDeprecatedTag(node) };
}

function createSyntaxReader(typescript) {
  return {
    findDecoratorCall: (node, name) => findDecoratorCall(typescript, node, name),
    readProperty: (objectLiteral, key) => readProperty(typescript, objectLiteral, key),
    readString: (expression) => readString(typescript, expression),
    isTrue: (expression) => isTrue(typescript, expression),
    readBindingList: (arrayLiteral) => readBindingList(typescript, arrayLiteral),
    readDoc: (node) => readDoc(typescript, node),
  };
}

module.exports = { createSyntaxReader };

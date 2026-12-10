/*
 * The order of literal options. The checker sorts union members by creation; the docs show
 * them as the source writes them.
 */
const { resolveAlias } = require('../program/read-public-api.cjs');

const MAX_ALIAS_DEPTH = 4;

/** The first declaration of a symbol, following import aliases. */
function readDeclaration(context, symbol) {
  const { typescript, checker } = context;
  return symbol && (resolveAlias(typescript, checker, symbol).declarations || [])[0];
}

/** Literal values of the alias a type reference names, in source order. */
function collectReferenceOrder(context, typeNode, order, depth) {
  const declaration = readDeclaration(context, context.checker.getSymbolAtLocation(typeNode.typeName));
  if (declaration && context.typescript.isTypeAliasDeclaration(declaration)) collectLiteralOrder(context, declaration.type, order, depth + 1);
}

/** Literal values in the order the source writes them, following type aliases. */
function collectLiteralOrder(context, typeNode, order, depth = 0) {
  const { typescript } = context;
  if (!typeNode || depth > MAX_ALIAS_DEPTH) return;
  if (typescript.isUnionTypeNode(typeNode)) typeNode.types.forEach((member) => collectLiteralOrder(context, member, order, depth + 1));
  else if (typescript.isParenthesizedTypeNode(typeNode)) collectLiteralOrder(context, typeNode.type, order, depth + 1);
  else if (typescript.isLiteralTypeNode(typeNode) && 'text' in typeNode.literal) order.push(typeNode.literal.text);
  else if (typescript.isIndexedAccessTypeNode(typeNode)) collectObjectOrder(context, typeNode.objectType, order);
  else if (typescript.isTypeReferenceNode(typeNode)) collectReferenceOrder(context, typeNode, order, depth);
}

/** The object literal behind `typeof Sizes`, or null. */
function readObjectLiteral(context, query) {
  const { typescript } = context;
  const declaration = readDeclaration(context, context.checker.getSymbolAtLocation(query.exprName));
  let initializer = declaration && typescript.isVariableDeclaration(declaration) ? declaration.initializer : null;
  while (initializer && (typescript.isAsExpression(initializer) || typescript.isSatisfiesExpression(initializer))) initializer = initializer.expression;
  if (!initializer || !typescript.isObjectLiteralExpression(initializer)) return null;
  return initializer;
}

/** `(typeof Sizes)[keyof typeof Sizes]`: the values of the `Sizes` object, in source order. */
function collectObjectOrder(context, objectTypeNode, order) {
  const { typescript } = context;
  const query = typescript.isParenthesizedTypeNode(objectTypeNode) ? objectTypeNode.type : objectTypeNode;
  if (!typescript.isTypeQueryNode(query)) return;
  const objectLiteral = readObjectLiteral(context, query);
  if (!objectLiteral) return;
  objectLiteral.properties.forEach((property) => {
    if (typescript.isPropertyAssignment(property) && typescript.isStringLiteralLike(property.initializer)) order.push(property.initializer.text);
  });
}

/** Enum members keep their declaration order. */
function enumMemberIndex(context, value) {
  const { typescript } = context;
  const declaration = value.symbol && value.symbol.valueDeclaration;
  return declaration && typescript.isEnumMember(declaration) ? declaration.parent.members.indexOf(declaration) : -1;
}

/** The written type to read the order from: the member's own node, else the alias declaration. */
function readSourceNode(context, type, typeNode) {
  const declaration = type.aliasSymbol && (type.aliasSymbol.declarations || [])[0];
  if (typeNode) return typeNode;
  return declaration && context.typescript.isTypeAliasDeclaration(declaration) ? declaration.type : null;
}

/**
 * The checker sorts union members by creation; the docs show them as the source writes them.
 * `typeNode` is the written type of the member, when there is one.
 */
function sortBySource(context, type, values, typeNode) {
  const indexOf = (value) => enumMemberIndex(context, value);
  if (values.every((value) => indexOf(value) >= 0)) return [...values].sort((first, second) => indexOf(first) - indexOf(second));
  const sourceNode = readSourceNode(context, type, typeNode);
  if (!sourceNode) return values;
  const order = [];
  collectLiteralOrder(context, sourceNode, order);
  const rank = (value) => (order.includes(String(value)) ? order.indexOf(String(value)) : order.length);
  return [...values].sort((first, second) => rank(first.value) - rank(second.value));
}

module.exports = { sortBySource };

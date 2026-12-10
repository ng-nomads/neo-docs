/*
 * A small static evaluator for story files (PLAN.md 2.5). It never runs code. It accepts object and
 * array literals, strings, numbers, booleans, null, template strings without expressions, `-1`,
 * local `const` references (`[...] as const`, `satisfies` too), spread of those, and member reads
 * on local const objects (`Sizes.Medium`). An enum member (`Mode.READ`) gives `{ enumRef, key }`, so
 * the caller can keep it only for an input of that enum. Anything else gives SKIP.
 */
const SKIP = Symbol('skip');

/** Name -> initializer of every top-level `const` in the file. */
function readConstants(typescript, sourceFile) {
  const constants = new Map();
  const enums = new Set();
  sourceFile.statements.forEach((statement) => {
    if (typescript.isEnumDeclaration(statement)) enums.add(statement.name.text);
    if (!typescript.isVariableStatement(statement)) return;
    statement.declarationList.declarations.forEach((declaration) => {
      if (typescript.isIdentifier(declaration.name) && declaration.initializer) constants.set(declaration.name.text, declaration.initializer);
    });
  });
  return { constants, enums };
}

function unwrap(typescript, node) {
  let current = node;
  while (current && (typescript.isAsExpression(current) || typescript.isParenthesizedExpression(current) || typescript.isSatisfiesExpression(current) || typescript.isTypeAssertionExpression(current))) current = current.expression;
  return current;
}

function evaluateObject(context, node, depth) {
  const { typescript } = context;
  const result = {};
  for (const property of node.properties) {
    if (typescript.isSpreadAssignment(property)) {
      const spread = evaluate(context, property.expression, depth + 1);
      if (spread && typeof spread === 'object' && !Array.isArray(spread)) Object.assign(result, spread);
      continue;
    }
    if (typescript.isShorthandPropertyAssignment(property)) {
      const value = evaluate(context, property.name, depth + 1);
      if (value !== SKIP) result[property.name.text] = value;
      continue;
    }
    if (!typescript.isPropertyAssignment(property) || !property.name || typescript.isComputedPropertyName(property.name)) continue;
    const value = evaluate(context, property.initializer, depth + 1);
    if (value !== SKIP) result[property.name.text] = value;
  }
  return result;
}

function evaluateArray(context, node, depth) {
  const items = [];
  for (const element of node.elements) {
    const value = evaluate(context, element, depth + 1);
    if (value === SKIP) return SKIP;
    items.push(value);
  }
  return items;
}

/** `Local.key` on a local const object, or an enum member reference. */
function evaluateMember(context, node, depth) {
  const { typescript } = context;
  if (!typescript.isIdentifier(node.expression)) return SKIP;
  const owner = node.expression.text;
  if (context.enums.has(owner) || /^[A-Z]/.test(owner) && !context.constants.has(owner)) return { enumRef: owner, key: node.name.text };
  const value = evaluate(context, node.expression, depth + 1);
  return value && typeof value === 'object' && node.name.text in value ? value[node.name.text] : SKIP;
}

function evaluate(context, raw, depth = 0) {
  const { typescript } = context;
  const node = unwrap(typescript, raw);
  if (!node || depth > 12) return SKIP;
  if (typescript.isStringLiteral(node) || typescript.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (typescript.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === typescript.SyntaxKind.TrueKeyword) return true;
  if (node.kind === typescript.SyntaxKind.FalseKeyword) return false;
  if (node.kind === typescript.SyntaxKind.NullKeyword) return null;
  if (typescript.isPrefixUnaryExpression(node) && node.operator === typescript.SyntaxKind.MinusToken) {
    const value = evaluate(context, node.operand, depth + 1);
    return typeof value === 'number' ? -value : SKIP;
  }
  if (typescript.isArrayLiteralExpression(node)) return evaluateArray(context, node, depth);
  if (typescript.isObjectLiteralExpression(node)) return evaluateObject(context, node, depth);
  if (typescript.isPropertyAccessExpression(node)) return evaluateMember(context, node, depth);
  if (typescript.isIdentifier(node) && context.constants.has(node.text)) return evaluate(context, context.constants.get(node.text), depth + 1);
  return SKIP;
}

function createEvaluator(typescript, sourceFile) {
  const context = { typescript, ...readConstants(typescript, sourceFile) };
  return { evaluate: (node) => evaluate(context, node), constants: context.constants };
}

module.exports = { createEvaluator, SKIP };

/*
 * What a class asks from dependency injection, from the syntax:
 *   - `inject(X)`, `inject<T>(X)`, a constructor parameter `x: X`, or `@Inject(X) x: T`;
 *   - `needsTemplate`: it injects TemplateRef, so it goes on an `<ng-template>` (a structural directive);
 *   - `classNames`: the injected classes (a library component here means "a child of that component");
 *   - `tokens`: injected tokens from a package (for example dialog data) with the type of the value.
 * The checker gives the types later; this file reads only the syntax.
 */

/** The module that the source file imports `name` from, when it is a package (not a relative path). */
function packageOf(typescript, sourceFile, name) {
  for (const statement of sourceFile.statements) {
    if (!typescript.isImportDeclaration(statement)) continue;
    const bindings = statement.importClause && statement.importClause.namedBindings;
    if (!bindings || !typescript.isNamedImports(bindings)) continue;
    const found = bindings.elements.some((element) => element.name.text === name);
    const specifier = statement.moduleSpecifier.text;
    if (found) return specifier.startsWith('.') ? null : specifier;
  }
  return null;
}

/** `inject(X)` / `inject<T>(X)` in a property initializer. */
function readInjectCall(typescript, member) {
  const call = typescript.isPropertyDeclaration(member) ? member.initializer : null;
  if (!call || !typescript.isCallExpression(call) || call.expression.getText() !== 'inject') return null;
  const target = call.arguments[0];
  if (!target || !typescript.isIdentifier(target)) return null;
  return { name: target.text, property: member.name.getText(), typeNode: (call.typeArguments || [])[0] || null };
}

/** `constructor(@Inject(X) public x: T, y: Y)`. */
function readConstructorParameters(typescript, classNode) {
  const constructor = classNode.members.find((member) => typescript.isConstructorDeclaration(member));
  if (!constructor) return [];
  return constructor.parameters.map((parameter) => {
    const decorators = (typescript.canHaveDecorators(parameter) && typescript.getDecorators(parameter)) || [];
    const injectCall = decorators.map((decorator) => decorator.expression)
      .find((expression) => typescript.isCallExpression(expression) && expression.expression.getText() === 'Inject');
    const typeName = parameter.type && typescript.isTypeReferenceNode(parameter.type) ? parameter.type.typeName.getText() : null;
    const tokenNode = injectCall && injectCall.arguments[0];
    const name = tokenNode && typescript.isIdentifier(tokenNode) ? tokenNode.text : typeName;
    return name ? { name, property: parameter.name.getText(), typeNode: injectCall ? parameter.type || null : null } : null;
  }).filter(Boolean);
}

/** True when `name` is an InjectionToken (checked by type, not by spelling). */
function isToken(context, node) {
  const { checker } = context;
  const symbol = node && checker.getSymbolAtLocation(node);
  const type = symbol ? checker.getTypeOfSymbol(symbol) : null;
  return !!type && !!type.symbol && type.symbol.name === 'InjectionToken';
}

/** The identifier node of an injected name, for the checker. */
function findIdentifier(typescript, classNode, name) {
  let found = null;
  const visit = (node) => {
    if (found) return;
    if (typescript.isIdentifier(node) && node.text === name && typescript.isCallExpression(node.parent)) found = node;
    else typescript.forEachChild(node, visit);
  };
  visit(classNode);
  return found;
}

function readInjections(context, classNode) {
  const { typescript } = context;
  const sourceFile = classNode.getSourceFile();
  const fromMembers = classNode.members.map((member) => readInjectCall(typescript, member)).filter(Boolean);
  const all = [...fromMembers, ...readConstructorParameters(typescript, classNode)];
  const tokens = [];
  for (const injection of all) {
    const from = packageOf(typescript, sourceFile, injection.name);
    if (!from || !injection.typeNode) continue;
    if (isToken(context, findIdentifier(typescript, classNode, injection.name))) tokens.push({ ...injection, from });
  }
  return {
    needsTemplate: all.some((injection) => injection.name === 'TemplateRef'),
    classNames: [...new Set(all.map((injection) => injection.name))],
    tokens,
  };
}

module.exports = { readInjections };

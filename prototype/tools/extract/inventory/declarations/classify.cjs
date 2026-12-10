/*
 * Gives each top-level declaration its inventory `kind`. Syntax only: the decorator name, the
 * `implements` list, the type annotation and the initializer. No type checker call here.
 *
 * Classes:   component, directive, pipe, module, guard, resolver, interceptor, service, class.
 * Variables: token, guard, resolver, interceptor (typed functions), function, constant.
 * Others:    interface, type, enum, function.
 */

/** The Angular router and HTTP interfaces that make a class a guard, a resolver or an interceptor. */
const CLASS_ROLES = {
  CanActivate: 'guard',
  CanActivateChild: 'guard',
  CanDeactivate: 'guard',
  CanMatch: 'guard',
  CanLoad: 'guard',
  Resolve: 'resolver',
  HttpInterceptor: 'interceptor',
};

/** The function types that make a constant a functional guard, resolver or interceptor. */
const FUNCTION_ROLES = {
  CanActivateFn: 'guard',
  CanActivateChildFn: 'guard',
  CanDeactivateFn: 'guard',
  CanMatchFn: 'guard',
  ResolveFn: 'resolver',
  HttpInterceptorFn: 'interceptor',
};

/** The class decorators that set the kind, first match wins. */
const DECORATOR_KINDS = [
  ['Component', 'component'],
  ['Directive', 'directive'],
  ['Pipe', 'pipe'],
  ['NgModule', 'module'],
];

/** The last name of a type reference: `CanActivate`, also for `router.CanActivate`. */
function lastNameOf(typescript, typeName) {
  return typescript.isIdentifier(typeName) ? typeName.text : typeName.right.text;
}

/** The names in the `implements` clauses of a class. */
function implementedNames(typescript, classNode) {
  const clauses = (classNode.heritageClauses || []).filter((clause) => clause.token === typescript.SyntaxKind.ImplementsKeyword);
  return clauses.flatMap((clause) => clause.types.map((type) => type.expression.getText().split('.').pop()));
}

/** The kind of a class declaration. `syntax` is classes/read-syntax.cjs. */
function classifyClass(typescript, syntax, classNode) {
  for (const [decorator, kind] of DECORATOR_KINDS) {
    if (syntax.findDecoratorCall(classNode, decorator)) return kind;
  }
  const role = implementedNames(typescript, classNode).map((name) => CLASS_ROLES[name]).find(Boolean);
  if (role) return role;
  return syntax.findDecoratorCall(classNode, 'Injectable') ? 'service' : 'class';
}

/** The type reference that types a variable: its annotation, or `x satisfies T`. */
function declaredTypeOf(typescript, declaration) {
  if (declaration.type) return declaration.type;
  const initializer = declaration.initializer;
  return initializer && typescript.isSatisfiesExpression && typescript.isSatisfiesExpression(initializer) ? initializer.type : null;
}

function isTokenCreation(typescript, initializer) {
  return !!initializer && typescript.isNewExpression(initializer) && initializer.expression.getText() === 'InjectionToken';
}

function isFunctionValue(typescript, initializer) {
  return !!initializer && (typescript.isArrowFunction(initializer) || typescript.isFunctionExpression(initializer));
}

/**
 * The kind of one `const` / `let` declaration, or null when the inventory skips it.
 * Tokens and typed guards are always kept. Other values only when the public API exports them.
 */
function classifyVariable(typescript, declaration, isPublic) {
  if (isTokenCreation(typescript, declaration.initializer)) return 'token';
  const typeNode = declaredTypeOf(typescript, declaration);
  if (typeNode && typescript.isTypeReferenceNode(typeNode)) {
    const role = FUNCTION_ROLES[lastNameOf(typescript, typeNode.typeName)];
    if (role) return role;
  }
  if (!isPublic) return null;
  return isFunctionValue(typescript, declaration.initializer) ? 'function' : 'constant';
}

/** The kind of a statement that is not a class or a variable, or null. */
function classifyOther(typescript, statement, isPublic) {
  if (typescript.isInterfaceDeclaration(statement)) return 'interface';
  if (typescript.isTypeAliasDeclaration(statement)) return 'type';
  if (typescript.isEnumDeclaration(statement)) return 'enum';
  if (typescript.isFunctionDeclaration(statement) && statement.body && isPublic) return 'function';
  return null;
}

module.exports = { classifyClass, classifyVariable, classifyOther, declaredTypeOf, CLASS_ROLES, FUNCTION_ROLES };

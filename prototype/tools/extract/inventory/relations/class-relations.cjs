/*
 * Edges that the code of a declaration gives, to library entities and to packages:
 *   extends / implements   heritage clauses of a class or an interface (Angular lifecycle
 *                          interfaces such as OnInit are left out: every component has them);
 *   injects                `inject(X)` anywhere in the declaration, constructor parameters,
 *                          `@Inject(X)`; via = the property or parameter name when there is one;
 *   content-query / view-query  `contentChild(X)`, `viewChildren(X)`, `@ContentChild(X)`, ...
 *                          with a class or token predicate (a string predicate names no node).
 */

const LIFECYCLE_HOOKS = new Set(['OnInit', 'OnDestroy', 'OnChanges', 'DoCheck', 'AfterContentInit', 'AfterContentChecked', 'AfterViewInit', 'AfterViewChecked']);
/** The calls (and decorator calls) that give an edge, by the called name. */
const CALL_TYPES = {
  inject: 'injects',
  Inject: 'injects',
  contentChild: 'content-query',
  contentChildren: 'content-query',
  ContentChild: 'content-query',
  ContentChildren: 'content-query',
  viewChild: 'view-query',
  viewChildren: 'view-query',
  ViewChild: 'view-query',
  ViewChildren: 'view-query',
};

function addHeritageEdges(context, found) {
  const { tools, resolver, edges } = context;
  const { typescript } = tools;
  const isInterface = typescript.isInterfaceDeclaration(found.node);
  for (const clause of found.node.heritageClauses || []) {
    const isExtends = clause.token === typescript.SyntaxKind.ExtendsKeyword;
    for (const type of clause.types) {
      if (LIFECYCLE_HOOKS.has(type.expression.getText())) continue;
      // `class A extends B` names a value; `implements` and interface `extends` name types.
      const target = isExtends && !isInterface ? resolver.targetOf(type.expression) : resolver.typeTargetOf(type.expression);
      if (target) edges.add(found.id, target.id, isExtends ? 'extends' : 'implements');
    }
  }
}

/** The name that holds a call result: `readonly x = inject(X)` gives 'x'. */
function holderName(typescript, call) {
  let node = call.parent;
  while (node && (typescript.isAsExpression(node) || typescript.isNonNullExpression(node) || typescript.isParenthesizedExpression(node))) node = node.parent;
  return node && (typescript.isPropertyDeclaration(node) || typescript.isVariableDeclaration(node)) && node.name ? node.name.getText() : undefined;
}

/** `contentChild` for `contentChild(X)` and `contentChild.required(X)`; null for other calls. */
function calleeName(typescript, call) {
  const callee = call.expression;
  if (typescript.isIdentifier(callee)) return callee.text;
  if (typescript.isPropertyAccessExpression(callee) && typescript.isIdentifier(callee.expression) && callee.name.text === 'required') return callee.expression.text;
  return null;
}

/** inject() calls and query calls or query decorators anywhere under the declaration. */
function addCallEdges(context, found) {
  const { tools, resolver, edges } = context;
  const { typescript } = tools;
  const visit = (node) => {
    if (typescript.isCallExpression(node)) {
      const name = calleeName(typescript, node);
      const first = node.arguments[0];
      const type = name && Object.hasOwn(CALL_TYPES, name) ? CALL_TYPES[name] : null;
      if (type && first && (typescript.isIdentifier(first) || typescript.isPropertyAccessExpression(first))) {
        const target = resolver.targetOf(first);
        const via = typescript.isDecorator(node.parent) ? node.parent.parent.name && node.parent.parent.name.getText() : holderName(typescript, node);
        if (target) edges.add(found.id, target.id, type, via);
      }
    }
    typescript.forEachChild(node, visit);
  };
  visit(found.node);
}

/**
 * Constructor parameters of an Angular class: `@Inject(X) x: T` gives X, else the type `x: X`.
 * A plain class is not made by the injector: its parameters are param-type edges (type-relations.cjs).
 */
function addConstructorEdges(context, found) {
  const { tools, resolver, edges } = context;
  const { typescript } = tools;
  if (found.kind === 'class') return;
  const constructor = (found.node.members || []).find((member) => typescript.isConstructorDeclaration(member));
  if (!constructor) return;
  for (const parameter of constructor.parameters) {
    const decorators = (typescript.canHaveDecorators(parameter) && typescript.getDecorators(parameter)) || [];
    const hasInject = decorators.some((decorator) => typescript.isCallExpression(decorator.expression) && decorator.expression.expression.getText() === 'Inject');
    if (hasInject) continue; // addCallEdges reads @Inject(X) as a call
    const typeNode = parameter.type && typescript.isTypeReferenceNode(parameter.type) ? parameter.type.typeName : null;
    const target = typeNode && resolver.targetOf(typeNode);
    if (target) edges.add(found.id, target.id, 'injects', parameter.name.getText());
  }
}

function addClassCodeEdges(context, found) {
  addHeritageEdges(context, found);
  addConstructorEdges(context, found);
  addCallEdges(context, found);
}

module.exports = { addClassCodeEdges, addHeritageEdges, addCallEdges };

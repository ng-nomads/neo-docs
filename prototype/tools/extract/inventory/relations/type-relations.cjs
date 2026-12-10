/*
 * Edges from written types to library models (interfaces, types, enums, classes, tokens):
 *   input-type / output-type   a component or directive input or output names the model;
 *   member-type                a property of an interface or a class names it;
 *   param-type / return-type   a public method or a function names it in a parameter or the result;
 *   type-reference             a type alias, a token value type or a constant type names it.
 * Only library targets count here: a package type (Signal, Observable) would only be noise.
 * Only written types are read (annotations and type arguments), never function bodies.
 */

/** The library entity ids that the type nodes under `roots` name. */
function collectTypeTargets(tools, resolver, roots) {
  const { typescript } = tools;
  const ids = new Set();
  const add = (node) => {
    const target = resolver.typeTargetOf(node);
    if (target && target.isLibrary) ids.add(target.id);
  };
  const visit = (node) => {
    if (typescript.isTypeReferenceNode(node)) add(node.typeName);
    else if (typescript.isTypeQueryNode(node)) add(node.exprName);
    else if (typescript.isExpressionWithTypeArguments(node)) add(node.expression);
    typescript.forEachChild(node, visit);
  };
  roots.filter(Boolean).forEach(visit);
  return [...ids];
}

/** The written type nodes of a class member or an interface member (no bodies). */
function typeRootsOfMember(typescript, member) {
  const roots = [member.type];
  const initializer = member.initializer;
  if (initializer && typescript.isCallExpression(initializer)) roots.push(...(initializer.typeArguments || []));
  if (initializer && typescript.isNewExpression(initializer)) roots.push(...(initializer.typeArguments || []));
  if (typescript.isSetAccessorDeclaration(member)) roots.push(...member.parameters.map((parameter) => parameter.type));
  return roots;
}

/** param-type and return-type edges of one function-like declaration. */
function addSignatureEdges(context, from, declaration, via) {
  const { tools, resolver, edges } = context;
  const parameterTypes = declaration.parameters.map((parameter) => parameter.type);
  collectTypeTargets(tools, resolver, parameterTypes).forEach((to) => edges.add(from, to, 'param-type', via));
  collectTypeTargets(tools, resolver, [declaration.type]).forEach((to) => edges.add(from, to, 'return-type', via));
}

function isPublicMember(typescript, member) {
  if (!member.name || typescript.isPrivateIdentifier(member.name)) return false;
  return !(typescript.getCombinedModifierFlags(member) & (typescript.ModifierFlags.Private | typescript.ModifierFlags.Protected));
}

/**
 * Member edges of a class. For a component or directive, `bindings` maps a property name to
 * 'input-type' / 'output-type' and only those members count. For any other class, every public
 * property gives member-type and every public method and the constructor give signature edges.
 */
function addClassMemberEdges(context, found, bindings = null) {
  const { tools, resolver, edges } = context;
  const { typescript } = tools;
  for (const member of found.node.members) {
    const name = member.name ? member.name.getText() : '';
    const type = bindings ? bindings.get(name) : 'member-type';
    if (!type || (!bindings && !isPublicMember(typescript, member))) continue;
    if (typescript.isMethodDeclaration(member)) addSignatureEdges(context, found.id, member, name);
    else collectTypeTargets(tools, resolver, typeRootsOfMember(typescript, member)).forEach((to) => edges.add(found.id, to, type, name));
  }
  const constructor = found.node.members.find((member) => typescript.isConstructorDeclaration(member));
  if (constructor && !bindings) addSignatureEdges(context, found.id, constructor, 'constructor');
}

/** member-type edges of an interface (and param/return types of its methods). */
function addInterfaceMemberEdges(context, found) {
  const { tools, resolver, edges } = context;
  const { typescript } = tools;
  for (const member of found.node.members) {
    const name = member.name ? member.name.getText() : '';
    if (typescript.isMethodSignature(member)) addSignatureEdges(context, found.id, member, name);
    else collectTypeTargets(tools, resolver, [member.type]).forEach((to) => edges.add(found.id, to, 'member-type', name || undefined));
  }
}

/** type-reference edges of a type alias, a token or a constant; signature edges of a function. */
function addValueTypeEdges(context, found) {
  const { tools, resolver, edges } = context;
  const { typescript } = tools;
  const { node } = found;
  if (typescript.isTypeAliasDeclaration(node)) {
    collectTypeTargets(tools, resolver, [node.type]).forEach((to) => edges.add(found.id, to, 'type-reference'));
    return;
  }
  if (typescript.isFunctionDeclaration(node)) { addSignatureEdges(context, found.id, node); return; }
  if (!typescript.isVariableDeclaration(node)) return;
  const value = node.initializer;
  if (value && (typescript.isArrowFunction(value) || typescript.isFunctionExpression(value))) addSignatureEdges(context, found.id, value);
  const roots = [node.type, ...((value && (typescript.isNewExpression(value) || typescript.isCallExpression(value)) && value.typeArguments) || [])];
  collectTypeTargets(tools, resolver, roots).forEach((to) => edges.add(found.id, to, 'type-reference'));
}

module.exports = { addClassMemberEdges, addInterfaceMemberEdges, addValueTypeEdges, collectTypeTargets };

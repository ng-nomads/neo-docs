/*
 * Finds the inputs, outputs and content queries of a class and of its library base classes.
 * This step reads only the syntax. Types are added later by the checker (resolve-members.cjs).
 */
const { resolveAlias } = require('../program/read-public-api.cjs');

const QUERY_DECORATORS = { ContentChild: false, ContentChildren: true };

function readQuery(tools, call, isMultiple, base, required = false) {
  const { syntax } = tools;
  const descendants = syntax.readProperty(call.arguments[1], 'descendants');
  return {
    ...base,
    kind: 'query',
    name: base.property,
    predicateNode: call.arguments[0],
    isMultiple,
    descendants: descendants ? syntax.isTrue(descendants) : !isMultiple,
    required,
  };
}

function readDecoratorInput(tools, member, base, inputCall) {
  const { typescript, syntax } = tools;
  const argument = inputCall.arguments[0];
  const alias = argument && typescript.isStringLiteral(argument) ? argument.text : syntax.readString(syntax.readProperty(argument, 'alias'));
  return {
    ...base,
    kind: 'input',
    api: 'decorator',
    name: alias || base.property,
    required: syntax.isTrue(syntax.readProperty(argument, 'required')),
    defaultNode: typescript.isPropertyDeclaration(member) ? member.initializer : undefined,
    transformNode: syntax.readProperty(argument, 'transform'),
    typeNode: typescript.isSetAccessor(member) ? member.parameters[0] && member.parameters[0].type : member.type,
  };
}

function readDecoratorMember(tools, member, base) {
  const { syntax } = tools;
  const inputCall = syntax.findDecoratorCall(member, 'Input');
  if (inputCall) return readDecoratorInput(tools, member, base, inputCall);
  const outputCall = syntax.findDecoratorCall(member, 'Output');
  if (outputCall) return { ...base, kind: 'output', api: 'decorator', name: syntax.readString(outputCall.arguments[0]) || base.property };
  for (const [decoratorName, isMultiple] of Object.entries(QUERY_DECORATORS)) {
    const queryCall = syntax.findDecoratorCall(member, decoratorName);
    if (queryCall) return readQuery(tools, queryCall, isMultiple, base);
  }
  return null;
}

function readSignalOutput(tools, call, callee, base) {
  const { syntax } = tools;
  const options = call.arguments[callee === 'output' ? 0 : 1];
  const alias = syntax.readString(syntax.readProperty(options, 'alias'));
  return { ...base, kind: 'output', api: callee === 'output' ? 'signal' : 'observable', name: alias || base.property };
}

function readSignalInput(tools, call, callee, required, base) {
  const { syntax } = tools;
  const options = required ? call.arguments[0] : call.arguments[1];
  const alias = syntax.readString(syntax.readProperty(options, 'alias'));
  return {
    ...base,
    kind: callee,
    api: 'signal',
    name: alias || base.property,
    required,
    defaultNode: required ? undefined : call.arguments[0],
    transformNode: syntax.readProperty(options, 'transform'),
    typeNode: call.typeArguments && call.typeArguments[0],
  };
}

function readSignalMember(tools, member, base) {
  const { typescript } = tools;
  if (!typescript.isPropertyDeclaration(member) || !member.initializer || !typescript.isCallExpression(member.initializer)) return null;
  const call = member.initializer;
  const calleeText = call.expression.getText();
  const required = /\.required$/.test(calleeText);
  const callee = calleeText.replace(/\.required$/, '');
  if (callee === 'contentChild' || callee === 'contentChildren') return readQuery(tools, call, callee === 'contentChildren', base, required);
  if (callee === 'output' || callee === 'outputFromObservable') return readSignalOutput(tools, call, callee, base);
  if (callee !== 'input' && callee !== 'model') return null;
  return readSignalInput(tools, call, callee, required, base);
}

function readMember(tools, member) {
  const { typescript, syntax } = tools;
  const isAccessor = typescript.isSetAccessor(member) || typescript.isGetAccessor(member);
  if (!typescript.isPropertyDeclaration(member) && !isAccessor) return null;
  const base = { property: member.name.getText(), ...syntax.readDoc(member) };
  return readDecoratorMember(tools, member, base) || readSignalMember(tools, member, base);
}

/** The declaration of the `extends` class, or its name when it is outside the documented libraries. */
function readBaseClass(tools, classNode) {
  const { typescript, checker, isLibraryFile } = tools;
  const clause = (classNode.heritageClauses || []).find((heritage) => heritage.token === typescript.SyntaxKind.ExtendsKeyword);
  const expression = clause && clause.types[0] && clause.types[0].expression;
  if (!expression) return {};
  const symbol = checker.getSymbolAtLocation(expression);
  const declaration = symbol && (resolveAlias(typescript, checker, symbol).declarations || [])[0];
  const isLibraryClass = declaration && typescript.isClassDeclaration(declaration) && isLibraryFile(declaration.getSourceFile().fileName);
  return { name: expression.getText(), declaration: isLibraryClass ? declaration : null };
}

/** Members of the class and its library base classes. Own members win over base members. */
function readClassMembers(tools, classNode, seen = new Set()) {
  seen.add(classNode);
  const base = readBaseClass(tools, classNode);
  const inherited = base.declaration && !seen.has(base.declaration)
    ? readClassMembers(tools, base.declaration, seen).members.map((member) => ({ inheritedFrom: base.declaration.name.text, ...member }))
    : [];
  const own = classNode.members.map((member) => readMember(tools, member)).filter(Boolean);
  const byKey = new Map();
  [...inherited, ...own].forEach((member) => byKey.set(`${member.kind}:${member.name}`, member));
  const externalBase = base.declaration ? null : base.name || null;
  return { members: [...byKey.values()], externalBase };
}

function createMemberReader(context, syntax) {
  const tools = { ...context, syntax };
  return { readClassMembers: (classNode) => readClassMembers(tools, classNode) };
}

module.exports = { createMemberReader };

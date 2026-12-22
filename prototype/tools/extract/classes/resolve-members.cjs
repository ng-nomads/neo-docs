/*
 * Adds checker types to the members of one entry class. Types are read on the entry class, so a
 * generic base class member gets the type arguments of the subclass.
 */
const { resolveAlias } = require('../program/read-public-api.cjs');
const { propertyType, resolveInput } = require('./resolve-input.cjs');

function instanceTypeOf(tools, classNode) {
  const { checker } = tools;
  return checker.getDeclaredTypeOfSymbol(checker.getSymbolAtLocation(classNode.name));
}

/** The payload of `OutputEmitterRef<T>`, `EventEmitter<T>` or `OutputRef<T>`. */
function readPayloadType(tools, outputType) {
  const { typescript, checker } = tools;
  if (!outputType) return undefined;
  if (outputType.aliasTypeArguments && outputType.aliasTypeArguments.length) return outputType.aliasTypeArguments[0];
  const isReference = outputType.objectFlags & typescript.ObjectFlags.Reference;
  return isReference ? checker.getTypeArguments(outputType)[0] : undefined;
}

function resolveOutput(tools, member, instanceType) {
  const payload = readPayloadType(tools, propertyType(tools, instanceType, member.property));
  const description = payload ? tools.describer.describeType(payload) : { type: 'unknown', typeImports: [], isTypeImportable: true };
  delete description.control;
  delete description.sample;
  delete description.options;
  const output = { kind: 'output', api: member.api, name: member.name, property: member.property, ...description, doc: member.doc || '', deprecated: !!member.deprecated };
  if (member.inheritedFrom) output.inheritedFrom = member.inheritedFrom;
  if (member.hostDirective) output.hostDirective = member.hostDirective;
  return output;
}

/** `model()` is an input and a `<name>Change` output (Angular adds the output). */
function modelChangeOutput(input) {
  const { type, typeImports, isTypeImportable, typeParameters } = input;
  const output = { kind: 'output', api: 'model', name: `${input.name}Change`, property: input.property, fromModel: input.name, type, typeImports, isTypeImportable, doc: `Emits when \`${input.name}\` changes (two-way binding).`, deprecated: false };
  if (typeParameters) output.typeParameters = typeParameters;
  return output;
}

function readPredicateClass(tools, predicateNode) {
  const { typescript, checker } = tools;
  if (!predicateNode || !typescript.isIdentifier(predicateNode)) return null;
  const symbol = checker.getSymbolAtLocation(predicateNode);
  return symbol ? resolveAlias(typescript, checker, symbol).name : null;
}

function resolveQuery(tools, member) {
  const query = { name: member.name, predicate: member.predicateNode ? member.predicateNode.getText() : '', isMultiple: member.isMultiple, descendants: member.descendants, required: !!member.required };
  const className = readPredicateClass(tools, member.predicateNode);
  if (className) query.predicateClass = className;
  if (member.inheritedFrom) query.inheritedFrom = member.inheritedFrom;
  return query;
}

function createMemberResolver(context, describer, sampler) {
  const tools = { ...context, describer, sampler };
  return {
    instanceTypeOf: (classNode) => instanceTypeOf(tools, classNode),
    resolveInput: (member, instanceType) => resolveInput(tools, member, instanceType),
    resolveOutput: (member, instanceType) => resolveOutput(tools, member, instanceType),
    modelChangeOutput,
    resolveQuery: (member) => resolveQuery(tools, member),
  };
}

module.exports = { createMemberResolver };

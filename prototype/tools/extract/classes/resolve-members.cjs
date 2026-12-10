/*
 * Adds checker types to the members of one entry class. Types are read on the entry class, so a
 * generic base class member gets the type arguments of the subclass.
 */
const { resolveAlias } = require('../program/read-public-api.cjs');
const { readAnatomyTag } = require('../anatomy/read-anatomy-tag.cjs');

function instanceTypeOf(tools, classNode) {
  const { checker } = tools;
  return checker.getDeclaredTypeOfSymbol(checker.getSymbolAtLocation(classNode.name));
}

function propertyType(tools, instanceType, property) {
  const symbol = instanceType.getProperty(property);
  return symbol ? tools.checker.getTypeOfSymbol(symbol) : undefined;
}

/** `InputSignalWithTransform<Read, Write>` keeps both types behind two brand properties. */
function readBrand(tools, signalType, brand) {
  const { checker } = tools;
  const property = checker.getPropertiesOfType(signalType).find((candidate) => candidate.escapedName.includes(brand));
  return property ? checker.getTypeOfSymbol(property) : undefined;
}

function transformWriteType(tools, transformNode) {
  const { checker } = tools;
  if (!transformNode) return undefined;
  const signature = checker.getTypeAtLocation(transformNode).getCallSignatures()[0];
  const parameter = signature && signature.getParameters()[0];
  return parameter ? checker.getTypeOfSymbol(parameter) : undefined;
}

/** The runtime value of a named default: `ButtonVariants.Filled` (enum) or `ButtonSizes.Medium` (const object). */
function readDefaultValue(tools, defaultNode) {
  const { typescript, checker } = tools;
  if (!defaultNode || !typescript.isPropertyAccessExpression(defaultNode)) return undefined;
  const constant = checker.getConstantValue(defaultNode);
  if (constant !== undefined) return constant;
  const type = checker.getTypeAtLocation(defaultNode);
  const isLiteral = type.flags & (typescript.TypeFlags.StringLiteral | typescript.TypeFlags.NumberLiteral);
  return isLiteral ? type.value : undefined;
}

/** A signal input keeps its types in brands; any other input uses the property type. */
function readInputTypes(tools, member, memberType) {
  const signalRead = memberType && readBrand(tools, memberType, 'INPUT_SIGNAL_BRAND_READ_TYPE');
  if (signalRead) return { read: signalRead, write: readBrand(tools, memberType, 'INPUT_SIGNAL_BRAND_WRITE_TYPE') };
  return { read: memberType, write: transformWriteType(tools, member.transformNode) || memberType };
}

/** The JSDoc of the property, for members found through metadata (maybe in an external base). */
function readPropertyDoc(tools, instanceType, property) {
  const { typescript, checker } = tools;
  const symbol = instanceType.getProperty(property);
  return symbol ? typescript.displayPartsToString(symbol.getDocumentationComment(checker)).trim() : '';
}

/** Adds the facts that only some inputs have: default, transform, base class, host directive. */
function addOptionalInputFacts(tools, input, member, write) {
  if (input.acceptsString === undefined) input.acceptsString = write ? tools.describer.acceptsString(write) : true;
  if (member.defaultNode) input.default = member.defaultNode.getText();
  const defaultValue = readDefaultValue(tools, member.defaultNode);
  if (defaultValue !== undefined) input.defaultValue = defaultValue;
  if (member.transformNode) input.transform = member.transformNode.getText();
  if (member.inheritedFrom) input.inheritedFrom = member.inheritedFrom;
  if (member.hostDirective) input.hostDirective = member.hostDirective;
}

/**
 * An input with no default and no control gets a render sample from its type (type-sample.cjs),
 * so it can render when nobody sets it. Inputs with a control already have a sample rule.
 */
function addRenderSample(tools, input, readType) {
  if (!readType || input.control !== 'none' || input.default !== undefined || input.sample !== undefined) return;
  const sample = tools.sampler.sampleOf(readType, input.name);
  if (sample !== undefined) input.sample = sample;
}

function resolveInput(tools, member, instanceType) {
  const { describer } = tools;
  const types = readInputTypes(tools, member, propertyType(tools, instanceType, member.property));
  const description = types.read ? describer.describeType(types.read, member.typeNode) : { type: 'unknown', control: 'none', typeImports: [], isTypeImportable: true };
  const write = types.write || types.read;
  const input = {
    kind: member.kind,
    api: member.api,
    name: member.name,
    property: member.property,
    ...description,
    ...describer.describeWriteType(write, types.read),
    required: !!member.required,
    doc: member.doc || readPropertyDoc(tools, instanceType, member.property),
    deprecated: !!member.deprecated,
  };
  addOptionalInputFacts(tools, input, member, write);
  addRenderSample(tools, input, types.read);
  input.anatomyTag = readAnatomyTag(tools, instanceType, member.property); // temporary; build-anatomy.cjs removes it
  return input;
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

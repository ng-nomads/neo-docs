/*
 * Describes one input or output type for the docs site: printed text, the control to show,
 * the options of a literal union or enum, a sample value, and the imports the text needs.
 */
const { createSampleReader } = require('./json-sample.cjs');
const { createImportReader } = require('./type-imports.cjs');
const { sortBySource } = require('./option-order.cjs');

function printType(tools, type) {
  const { typescript, checker } = tools;
  const format = typescript.TypeFormatFlags.NoTruncation | typescript.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;
  return checker.typeToString(type, undefined, format);
}

function isNullish(tools, type) {
  const flags = tools.typescript.TypeFlags;
  return (type.flags & (flags.Null | flags.Undefined | flags.Void)) !== 0;
}

function readValues(tools, type) {
  return (type.isUnion() ? type.types : [type]).filter((member) => !isNullish(tools, member));
}

function classify(tools, type) {
  const flags = tools.typescript.TypeFlags;
  if (type.flags & flags.EnumLiteral && !(type.flags & flags.StringLiteral)) return 'other';
  if (type.flags & (flags.Boolean | flags.BooleanLiteral)) return 'boolean';
  if (type.flags & flags.Number) return 'number';
  if (type.flags & (flags.StringLiteral | flags.NumberLiteral)) return 'literal';
  if (type.flags & (flags.String | flags.TemplateLiteral)) return 'string';
  return 'other';
}

/** One control per type: text only when a plain string fits, never for objects. */
function chooseControl(tools, type) {
  const kinds = new Set(readValues(tools, type).map((value) => classify(tools, value)));
  if (!kinds.size || kinds.has('other')) return tools.samples.isJsonSafe(type) && kinds.size ? 'json' : 'none';
  const only = (...allowed) => [...kinds].every((kind) => allowed.includes(kind));
  if (only('boolean') || (kinds.has('boolean') && only('boolean', 'string'))) return 'boolean';
  if (only('number')) return 'number';
  if (only('literal')) return 'options';
  if (kinds.has('string') && only('string', 'literal', 'number')) return 'text';
  if (kinds.has('number') && only('number', 'literal')) return 'number';
  return 'none';
}

/** Enum name and keys when every value is a member of one enum. */
function readEnum(tools, values) {
  const { typescript } = tools;
  const parents = values.map((value) => {
    const declaration = value.symbol && value.symbol.valueDeclaration;
    return declaration && typescript.isEnumMember(declaration) ? declaration.parent : null;
  });
  if (!parents[0] || parents.some((parent) => parent !== parents[0])) return null;
  return { enumName: parents[0].name.text, enumKeys: values.map((value) => value.symbol.name) };
}

/** True when a static attribute (a string) can be written to an input of this type. */
function acceptsString(tools, type) {
  const flags = tools.typescript.TypeFlags;
  if (type.flags & (flags.Any | flags.Unknown)) return true;
  return readValues(tools, type).some((member) => member.flags & (flags.String | flags.TemplateLiteral));
}

function describeType(tools, type, typeNode) {
  const found = tools.importReader.readImports(type);
  const description = {
    type: printType(tools, type),
    control: chooseControl(tools, type),
    typeImports: found.imports,
    isTypeImportable: found.unresolved.length === 0 && !/import\(/.test(printType(tools, type)),
  };
  if (found.typeParameters.length) description.typeParameters = found.typeParameters;
  if (description.control === 'options') {
    const values = sortBySource(tools, type, readValues(tools, type), typeNode);
    description.options = [...new Set(values.map((value) => value.value))];
    Object.assign(description, readEnum(tools, values));
  }
  if (description.control === 'json') description.sample = tools.samples.makeSample(type);
  return description;
}

/** Extra facts for an input whose write type differs from its read type (a transform). */
function describeWriteType(tools, writeType, readType) {
  if (!writeType || writeType === readType) return {};
  const found = tools.importReader.readImports(writeType);
  return {
    writeType: printType(tools, writeType),
    writeImports: found.imports,
    isWriteTypeImportable: found.unresolved.length === 0,
    acceptsString: acceptsString(tools, writeType),
  };
}

function createTypeDescriber(context, publicApi, externalModules, packageName) {
  const samples = createSampleReader(context);
  const importReader = createImportReader(context, publicApi, externalModules, packageName);
  const tools = { ...context, samples, importReader };
  return {
    describeType: (type, typeNode) => describeType(tools, type, typeNode),
    describeWriteType: (writeType, readType) => describeWriteType(tools, writeType, readType),
    acceptsString: (type) => acceptsString(tools, type),
    printType: (type) => printType(tools, type),
  };
}

module.exports = { createTypeDescriber };

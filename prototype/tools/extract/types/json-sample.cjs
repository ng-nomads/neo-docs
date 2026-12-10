/*
 * JSON-safe types and sample values. A JSON-safe type gets a JSON control in the docs site.
 * A sample is a small value that fits the type: required properties only, one array item.
 */
const MAX_DEPTH = 4;

function readFlagGroups(typescript) {
  const flags = typescript.TypeFlags;
  const primitive = flags.String | flags.Number | flags.Boolean | flags.StringLiteral | flags.NumberLiteral | flags.BooleanLiteral;
  return { flags, primitive, nullish: flags.Null | flags.Undefined };
}

/** True for a class instance, a function or a constructor: values JSON cannot hold. */
function isCodeObject(context, type) {
  const { typescript } = context;
  const symbol = type.symbol;
  if (symbol && symbol.flags & typescript.SymbolFlags.Class) return true;
  return type.getCallSignatures().length > 0 || type.getConstructSignatures().length > 0;
}

/** Plain data only: no class instances, no functions, no enums inside objects. */
function isJsonSafe(context, type, depth = 0) {
  const { checker } = context;
  const { flags, primitive, nullish } = readFlagGroups(context.typescript);
  if (depth > MAX_DEPTH) return false;
  if (type.flags & flags.EnumLiteral) return false;
  if (type.flags & (primitive | nullish)) return true;
  if (type.isUnion()) return type.types.every((member) => isJsonSafe(context, member, depth + 1));
  if (checker.isArrayType(type)) return isJsonSafe(context, checker.getTypeArguments(type)[0], depth + 1);
  if (!(type.flags & flags.Object) || checker.isTupleType(type)) return false;
  if (isCodeObject(context, type)) return false;
  return checker.getPropertiesOfType(type).every((property) => isJsonSafe(context, checker.getTypeOfSymbol(property), depth + 1));
}

function makePrimitiveSample(context, type) {
  const { flags } = readFlagGroups(context.typescript);
  if (type.flags & flags.StringLiteral) return type.value;
  if (type.flags & flags.NumberLiteral) return type.value;
  if (type.flags & flags.BooleanLiteral) return type.intrinsicName === 'true';
  if (type.flags & flags.Boolean) return false;
  if (type.flags & flags.Number) return 0;
  if (type.flags & flags.String) return 'Text';
  return null;
}

function makeObjectSample(context, type, depth) {
  const { typescript, checker } = context;
  const sample = {};
  for (const property of checker.getPropertiesOfType(type)) {
    if (property.flags & typescript.SymbolFlags.Optional) continue;
    sample[property.name] = makeSample(context, checker.getTypeOfSymbol(property), depth + 1);
  }
  return sample;
}

/** A small value of `type`. Call it only for a JSON-safe type. */
function makeSample(context, type, depth = 0) {
  const { checker } = context;
  const { primitive, nullish } = readFlagGroups(context.typescript);
  if (type.isUnion()) {
    const member = type.types.find((part) => !(part.flags & nullish)) || type.types[0];
    return makeSample(context, member, depth + 1);
  }
  if (type.flags & (primitive | nullish)) return makePrimitiveSample(context, type);
  if (depth > MAX_DEPTH) return checker.isArrayType(type) ? [] : {};
  // One element, so the sample shows the shape of the items.
  if (checker.isArrayType(type)) return [makeSample(context, checker.getTypeArguments(type)[0], depth + 1)];
  return makeObjectSample(context, type, depth);
}

function createSampleReader(context) {
  return {
    isJsonSafe: (type) => isJsonSafe(context, type),
    makeSample: (type) => makeSample(context, type),
  };
}

module.exports = { createSampleReader };

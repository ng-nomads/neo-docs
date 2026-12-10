/*
 * A render sample from a TypeScript type: a value that lets a component render when the input (or
 * the injected data) has no value. It is a fuller value than the JSON-control sample (json-sample.cjs):
 *   - an interface, object type or data class (properties only) -> an object with its required fields,
 *     plus its optional fields that are objects; an object with no required field gets its optional
 *     fields too, so it is not empty;
 *   - an array -> `listLength` items (config `samples.listLength`, default 3);
 *   - a union or an enum -> the first member (simple members first);
 *   - a string -> words from the field name ("primaryLabel" -> "Primary label"); a number and a
 *     boolean -> the config `samples` values; a type parameter -> its constraint, else a string.
 * `any`, `unknown`, functions, class instances with methods and types from .d.ts files (Date,
 * HTMLElement, TemplateRef) cannot be sampled: the result is undefined. Depth is limited.
 */
const NO_SAMPLE = undefined;
const DEFAULT_SETTINGS = { string: 'Sample text', number: 1, boolean: false, listLength: 3, depth: 3 };

/** "primaryLabel" -> "Primary label". */
function sentenceOf(name) {
  const words = String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "items" -> "item": the name of one element of a list. */
const singularOf = (name) => (name ? String(name).replace(/ies$/, 'y').replace(/s$/, '') : name);

/** A string that fits the field name. Media fields stay empty, so no broken picture or icon fetch shows. */
function makeText(settings, name, index) {
  const suffix = index === undefined ? '' : ` ${index + 1}`;
  if (!name) return `${settings.string}${suffix}`;
  if (/svg|(image|img|src|url|avatar|thumbnail|picture|photo)$/i.test(name)) return '';
  if (/icon$/i.test(name)) return 'info';
  if (/(href|link)$/i.test(name)) return '#';
  if (/(^|[a-z])(id|key|uid)$/i.test(name)) return `${sentenceOf(name).toLowerCase().replace(/ /g, '-')}-${index === undefined ? 1 : index + 1}`;
  return `${sentenceOf(name)}${suffix}`;
}

function flagsOf(context) {
  const flags = context.typescript.TypeFlags;
  return {
    flags,
    empty: flags.Any | flags.Unknown | flags.Never | flags.Void | flags.Undefined | flags.Null | flags.ESSymbolLike | flags.BigIntLike,
    nullish: flags.Undefined | flags.Null | flags.Void,
    simple: flags.StringLike | flags.NumberLike | flags.BooleanLike | flags.EnumLike,
  };
}

/** True for a type that is declared in a .d.ts file (Date, HTMLElement, TemplateRef, Observable). */
function isFromDeclarationFile(type) {
  const declarations = (type.aliasSymbol || type.symbol || {}).declarations || [];
  return declarations.length > 0 && declarations.every((declaration) => declaration.getSourceFile().isDeclarationFile);
}

/** True for a class with methods or accessors: a service or a controller, not plain data. */
function isCodeClass(context, type) {
  const { typescript } = context;
  const symbol = type.symbol;
  if (!symbol || !(symbol.flags & typescript.SymbolFlags.Class)) return false;
  return context.checker.getPropertiesOfType(type).some((property) => property.flags & (typescript.SymbolFlags.Method | typescript.SymbolFlags.Accessor));
}

function makePrimitive(context, settings, type, name, index) {
  const { flags } = flagsOf(context);
  if (type.flags & flags.BooleanLiteral) return type.intrinsicName === 'true';
  if (type.flags & flags.Boolean) return settings.boolean;
  if (type.flags & (flags.StringLiteral | flags.NumberLiteral)) return type.value;
  if (type.flags & (flags.String | flags.TemplateLiteral)) return makeText(settings, name, index);
  if (type.flags & flags.Number) return index === undefined ? settings.number : index + 1;
  return NO_SAMPLE;
}

/** Simple members first (literals, strings, numbers), then objects. Stable for the same program. */
function makeUnion(walk, context, type, name, depth, index) {
  const { nullish, simple } = flagsOf(context);
  const members = type.types.filter((member) => !(member.flags & nullish));
  if (members.length && members.every((member) => member.flags & context.typescript.TypeFlags.BooleanLiteral)) return walk.settings.boolean;
  const ordered = [...members.filter((member) => member.flags & simple), ...members.filter((member) => !(member.flags & simple))];
  for (const member of ordered) {
    const value = walk.sample(member, name, depth, index);
    if (value !== NO_SAMPLE) return value;
  }
  return NO_SAMPLE;
}

function makeList(walk, elementType, name, depth) {
  const items = [];
  for (let at = 0; at < walk.settings.listLength; at++) {
    const value = walk.sample(elementType, singularOf(name), depth + 1, at);
    if (value === NO_SAMPLE) return NO_SAMPLE;
    items.push(value);
  }
  return items;
}

function isObjectLike(context, type) {
  const { nullish, simple } = flagsOf(context);
  const members = type.isUnion() ? type.types.filter((member) => !(member.flags & nullish)) : [type];
  return members.length > 0 && members.every((member) => !(member.flags & simple));
}

/**
 * Required fields always; optional object fields when they can be sampled; all optional fields when
 * nothing is required. A field with no sample (a template, a callback) is left out: the object
 * still renders, and the component sees that field as not set.
 */
function makeObject(walk, context, type, depth, index) {
  const { typescript, checker } = context;
  const properties = checker.getPropertiesOfType(type);
  if (properties.some((property) => !(property.flags & typescript.SymbolFlags.Optional) && property.flags & typescript.SymbolFlags.Method)) return NO_SAMPLE;
  const fields = properties.filter((property) => !(property.flags & typescript.SymbolFlags.Method));
  const hasRequired = fields.some((property) => !(property.flags & typescript.SymbolFlags.Optional));
  const result = {};
  for (const property of fields) {
    const isOptional = !!(property.flags & typescript.SymbolFlags.Optional);
    const fieldType = checker.getTypeOfSymbol(property);
    if (isOptional && hasRequired && !isObjectLike(context, fieldType)) continue;
    const value = walk.sample(fieldType, property.name, depth + 1, index);
    if (value !== NO_SAMPLE) result[property.name] = value;
  }
  return fields.length && !Object.keys(result).length ? NO_SAMPLE : result;
}

function sampleType(walk, context, type, name, depth, index) {
  const { checker } = context;
  const { flags, empty } = flagsOf(context);
  if (type.isUnion()) return makeUnion(walk, context, type, name, depth, index);
  if (type.flags & empty) return NO_SAMPLE;
  if (type.flags & flags.TypeParameter) {
    const constraint = checker.getBaseConstraintOfType(type);
    const isOpen = !constraint || constraint === type || constraint.flags & (flags.Unknown | flags.Any);
    return isOpen ? makeText(walk.settings, name, index) : walk.sample(constraint, name, depth, index);
  }
  const primitive = makePrimitive(context, walk.settings, type, name, index);
  if (primitive !== NO_SAMPLE) return primitive;
  if (!(type.flags & flags.Object) || depth > walk.settings.depth) return NO_SAMPLE;
  if (checker.isArrayType(type)) return makeList(walk, checker.getTypeArguments(type)[0], name, depth);
  if (checker.isTupleType(type)) return NO_SAMPLE;
  if (type.getCallSignatures().length || type.getConstructSignatures().length) return NO_SAMPLE;
  if (isFromDeclarationFile(type) || isCodeClass(context, type)) return NO_SAMPLE;
  return makeObject(walk, context, type, depth, index);
}

/**
 * @param context  { typescript, checker }
 * @param samples  the config `samples` block: string, number, boolean, listLength, depth
 * Returns { sampleOf(type, name) }: a JSON value, or undefined when the type gives no sample.
 */
function createTypeSampler(context, samples = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...samples };
  const walk = { settings };
  walk.sample = (type, name, depth, index) => sampleType(walk, context, type, name, depth, index);
  return { sampleOf: (type, name) => walk.sample(type, name, 0, undefined) };
}

module.exports = { createTypeSampler, makeText, sentenceOf };

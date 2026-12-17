// @ts-check
/*
 * One template binding per input, chosen by the type (PLAN section 7.6, C1 to C4):
 * a static attribute only when a string fits, a property binding otherwise, two-way binding for model().
 */
import { fieldName, genericNote, inputTypeText, toTsLiteral, toTsString, withNote } from './code-names.js';
import { esc } from '../core/dom.js';
import { inputKind, LIB, parseDefault, requiredSample } from '../core/library-state.js';

function isChanged(input, value) {
  if (value === null && input.default === 'null') return false;
  const base = parseDefault(input);
  if (inputKind(input) === 'json') return JSON.stringify(value) !== JSON.stringify(base);
  return value !== base && !(value === '' && (base === '' || base == null));
}

/** Required inputs always show (C1). Inputs with no control show only when required (C4). */
function isEmitted(input, value) {
  if (input.required) return true;
  const kind = inputKind(input);
  if (kind === 'none' || value === undefined) return false;
  if (value === '' && kind !== 'text') return false;
  return isChanged(input, value);
}

/** Adds a typed field to the host class and the imports its type needs. */
function addTypedField(usage, entry, input, makeLine) {
  const type = inputTypeText(entry, input);
  type.imports.forEach((typeImport) => usage.addImport(typeImport.module, typeImport.name));
  const line = makeLine(type.text);
  usage.fields.push(type.isGeneric ? withNote(line, genericNote(entry)) : line);
}

/** `Mode.READ` for an enum value, with the enum imported; null when the enum cannot be imported. */
function enumReference(usage, input, value) {
  if (!input.enumName) return null;
  const enumImport = (input.typeImports || []).find((typeImport) => typeImport.name === input.enumName);
  const key = input.enumKeys[input.options.indexOf(value)];
  if (!enumImport || !key) return null;
  usage.addImport(enumImport.module, input.enumName);
  return `${input.enumName}.${key}`;
}

/** An enum the package does not export cannot be written in app code: a note, no binding. */
function addEnumNote(usage, input) {
  usage.notes.push(`${input.enumName} is not exported from ${LIB.name}, so apps cannot set ${input.name}.`);
  return null;
}

function enumBinding(usage, input, value) {
  const reference = enumReference(usage, input, value);
  if (!reference) return addEnumNote(usage, input);
  usage.addField(`protected readonly ${input.enumName} = ${input.enumName};`);
  return `[${input.name}]="${reference}"`;
}

function textBinding(input, value) {
  const text = String(value);
  if (input.acceptsString !== false && !text.includes('{{')) return `${input.name}="${text.replace(/"/g, '&quot;')}"`;
  return `[${input.name}]="${toTsString(text).replace(/"/g, '&quot;')}"`;
}

function modelBinding(usage, entry, input, value) {
  const field = fieldName(input.name);
  const hasValue = value !== '' && value !== undefined;
  const reference = hasValue && input.enumName ? enumReference(usage, input, value) : null;
  if (hasValue && input.enumName && !reference) return addEnumNote(usage, input);
  const literal = hasValue ? reference || toTsLiteral(value) : 'undefined!';
  usage.addImport('@angular/core', 'signal');
  addTypedField(usage, entry, input, (type) => `protected readonly ${field} = signal<${type}>(${literal});${hasValue ? '' : ' // Set a value.'}`);
  return `[(${input.name})]="${field}"`;
}

/**
 * The attribute text for one input, plus the fields and imports it needs. Null when it cannot be bound.
 *
 * @param {any} usage The usage builder (see usage-model.js).
 * @param {Entry} entry
 * @param {Input} input
 * @param {unknown} value
 * @returns {string | null}
 */
export function bindInput(usage, entry, input, value) {
  const kind = inputKind(input);
  const field = fieldName(input.name);
  if (input.kind === 'model') return modelBinding(usage, entry, input, value);
  if (kind === 'none') {
    addTypedField(usage, entry, input, (type) => `protected readonly ${field}!: ${type}; // Set a value.`);
    return `[${input.name}]="${field}"`;
  }
  if (kind === 'json') {
    addTypedField(usage, entry, input, (type) => `protected readonly ${field}: ${type} = ${JSON.stringify(value)};`);
    return `[${input.name}]="${field}"`;
  }
  if (kind === 'options' && input.enumName) return enumBinding(usage, input, value);
  if (kind === 'options' && typeof value === 'number') return `[${input.name}]="${value}"`;
  if (kind === 'options') return String(value).includes('{{') ? textBinding({ ...input, acceptsString: false }, value) : `${input.name}="${esc(value)}"`;
  if (kind === 'boolean' || kind === 'number') return `[${input.name}]="${value}"`;
  return textBinding(input, value);
}

/**
 * The selector as a tag. `[nnFoo]` becomes `<div nnFoo>`; `mat-calendar[nnFoo]` becomes
 * `<mat-calendar nnFoo>` and the host element is imported from SITE.externalElements.
 *
 * @param {Entry} entry
 * @returns {{ tag: string, attribute: string | null }}
 */
export function hostTag(entry) {
  const selector = entry.selector.split(',')[0].trim();
  const attributeOnly = selector.match(/^\[([\w-]+)\]$/);
  const qualified = selector.match(/^([\w-]+)\[([\w-]+)\]$/);
  if (attributeOnly) return { tag: 'div', attribute: attributeOnly[1] };
  if (qualified) return { tag: qualified[1], attribute: qualified[2] };
  return { tag: selector, attribute: null };
}

/**
 * The inputs to show, with their values. The selector input is forced when it cannot take "" (I1 #6).
 *
 * @param {Entry} entry
 * @param {Record<string, any>} values
 * @param {string | null} selectorAttribute
 * @returns {{ input: Input, value: unknown }[]}
 */
export function emittedInputs(entry, values, selectorAttribute) {
  return entry.inputs.flatMap((input) => {
    const value = values[input.name];
    const isCleared = value === '' && inputKind(input) !== 'text';
    if (input.required && isCleared) return [{ input, value: requiredSample(input) }];
    if (isEmitted(input, value)) return [{ input, value }];
    const isSelectorInput = input.name === selectorAttribute && input.acceptsString === false;
    if (!isSelectorInput) return [];
    return [{ input, value: inputKind(input) === 'boolean' ? true : value }];
  });
}

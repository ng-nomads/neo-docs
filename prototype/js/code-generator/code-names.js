// @ts-check
/*
 * Names and literals for generated code, and the TypeScript type text of inputs and outputs.
 * No DOM here: tools/checks/compile-check runs the code generator in Node.
 */
import { SITE } from '../core/site-config.js';

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/**
 * Changes a camelCase text to kebab-case.
 *
 * @param {string} text
 * @returns {string}
 */
export const kebabCase = (text) => text.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
/** "value-change" -> "valueChange". Angular allows dashes in aliases; TypeScript names do not. */
const camelCase = (text) => text.replace(/[-.:]+(\w)/g, (_, letter) => letter.toUpperCase()).replace(/\W/g, '');
/**
 * Gives the name of the handler method for an output.
 *
 * @param {string} outputName
 * @returns {string}
 */
export const handlerName = (outputName) => `on${capitalize(camelCase(outputName))}`;
/**
 * Gives the name of the host field for an input.
 *
 * @param {string} inputName
 * @returns {string}
 */
export const fieldName = (inputName) => camelCase(inputName);

/**
 * A TypeScript string literal in single quotes.
 *
 * @param {unknown} text
 * @returns {string}
 */
export const toTsString = (text) => `'${String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

/**
 * A TypeScript literal for a control value: string, number, boolean or JSON data.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function toTsLiteral(value) {
  if (typeof value === 'string') return toTsString(value);
  if (value === undefined) return 'undefined';
  return JSON.stringify(value);
}

/**
 * "<prefix>text-input" -> "TextInput": the name of the host component in the generated code.
 *
 * @param {Entry} entry
 * @returns {string}
 */
export function hostClassName(entry) {
  const prefix = SITE.selectorPrefix || '';
  const bare = prefix.replace(/-$/, '');
  const id = prefix && entry.id.startsWith(prefix) ? entry.id.slice(prefix.length) : bare && entry.id.startsWith(bare) ? entry.id.slice(bare.length) : entry.id;
  const base = id.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
  return capitalize(camelCase(base)) || 'Demo';
}

/** Replaces the type parameters of the class with `unknown` (C6). */
function closeGenerics(entry, text) {
  let isGeneric = false;
  const closed = (entry.typeParameters || []).reduce((result, parameter) => result.replace(new RegExp(`\\b${parameter}\\b`, 'g'), () => {
    isGeneric = true;
    return 'unknown';
  }), text);
  return { text: closed, isGeneric };
}

/**
 * The type of an input as the host component writes it. When the type has a name the package does
 * not export, the type is read from the class instead: `ReturnType<Class['property']>` for signals.
 *
 * @param {Entry} entry
 * @param {Input} input
 * @returns {{ text: string, isGeneric: boolean, imports: { module: string, name: string }[] }}
 */
export function inputTypeText(entry, input) {
  const useWrite = input.writeType && input.writeType !== 'unknown';
  const text = useWrite ? input.writeType : input.type;
  const isImportable = useWrite ? input.isWriteTypeImportable : input.isTypeImportable;
  if (isImportable && text !== 'any') {
    return { ...closeGenerics(entry, text), imports: (useWrite ? input.writeImports : input.typeImports) || [] };
  }
  const typeArguments = (entry.typeParameters || []).length ? `<${entry.typeParameters.map(() => 'unknown').join(', ')}>` : '';
  const member = `${entry.exportName || entry.className}${typeArguments}['${input.property}']`;
  const isSignal = input.api === 'signal' || input.kind === 'model';
  return { text: isSignal ? `ReturnType<${member}>` : member, isGeneric: false, imports: [] };
}

/**
 * The payload type of an output handler. `unknown` when the type cannot be written (C6, C9).
 *
 * @param {Entry} entry
 * @param {Output} output
 * @returns {{ text: string, isGeneric: boolean, imports: { module: string, name: string }[] }}
 */
export function payloadTypeText(entry, output) {
  if (!output.isTypeImportable || output.type === 'any' || output.type === 'unknown') return { text: 'unknown', isGeneric: false, imports: [] };
  return { ...closeGenerics(entry, output.type), imports: output.typeImports || [] };
}

/**
 * The note for a line where a type parameter became `unknown`: "T is generic. Use your type."
 *
 * @param {Entry} entry
 * @returns {string}
 */
export const genericNote = (entry) => `${(entry.typeParameters || []).join(', ')} is generic. Use your type.`;

/**
 * Adds a note as a line-end comment, or to the comment the line already has.
 *
 * @param {string} line
 * @param {string} note
 * @returns {string}
 */
export const withNote = (line, note) => (line.includes('//') ? `${line} ${note}` : `${line} // ${note}`);

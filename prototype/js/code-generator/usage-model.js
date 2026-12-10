// @ts-check
/*
 * The usage of one entry in its current state: template attributes, host fields, handlers, imports
 * and warnings. usage-template.js and usage-typescript.js print it.
 */
import { genericNote, handlerName, payloadTypeText, withNote } from './code-names.js';
import { findContentEntries } from './content-imports.js';
import { bindInput, emittedInputs, hostTag } from './input-bindings.js';
import { contentOf, LIB, valuesOf } from '../core/library-state.js';
import { SITE } from '../core/site-config.js';

function createUsage() {
  const usage = {
    attributes: [],
    fields: [],
    handlers: [],
    warnings: [], // Block Copy of the TypeScript tab.
    notes: [], // Shown as comments only.
    componentImports: [],
    imports: new Map(), // module -> Set of names
    addImport(module, name) {
      if (!usage.imports.has(module)) usage.imports.set(module, new Set());
      usage.imports.get(module).add(name);
    },
    addField(line) {
      if (!usage.fields.includes(line)) usage.fields.push(line);
    },
    addComponent(name, module) {
      usage.addImport(module, name);
      if (!usage.componentImports.includes(name)) usage.componentImports.push(name);
    },
  };
  return usage;
}

/**
 * Imports a component or directive from the public API (C5). A class the package does not export
 * gets a warning, or, for tools/checks/compile-check only, an import from `options.importInternal(entry)`.
 */
function importEntry(usage, entry, options) {
  if (entry.isPublic) {
    usage.addComponent(entry.exportName || entry.className, entry.importFrom);
    return;
  }
  if (options.importInternal) {
    usage.addComponent(entry.className, options.importInternal(entry));
    return;
  }
  usage.warnings.push(`${entry.className} is not exported from ${LIB.name}. Apps cannot import it.`, `Source file: ${entry.path}`);
}

function addOutputHandlers(usage, entry) {
  entry.outputs.forEach((output) => {
    if (output.fromModel) return;
    const name = handlerName(output.name);
    const isVoid = output.type === 'void' || output.type === 'undefined';
    usage.attributes.push(`(${output.name})="${name}(${isVoid ? '' : '$event'})"`);
    const payload = isVoid ? null : payloadTypeText(entry, output);
    if (payload) payload.imports.forEach((typeImport) => usage.addImport(typeImport.module, typeImport.name));
    const parameter = payload ? `event: ${payload.text}` : '';
    const opening = `  protected ${name}(${parameter}): void {`;
    const firstLine = payload && payload.isGeneric ? withNote(opening, genericNote(entry)) : opening;
    usage.handlers.push(`${firstLine}\n    // TODO: handle ${output.name}\n  }`);
  });
}

function addFormControl(usage, entry) {
  if (!entry.isFormControl) return;
  usage.attributes.push('[formControl]="control"');
  usage.addField('protected readonly control = new FormControl<unknown>(null);');
  usage.addImport('@angular/forms', 'FormControl');
  usage.addComponent('ReactiveFormsModule', '@angular/forms');
}

/**
 * Builds the usage. `options.values` and `options.content` default to the page state.
 *
 * @param {Entry} entry
 * @param {{ values?: Record<string, any>, content?: string, importInternal?: (entry: Entry) => string }} [options]
 * @returns {any}
 */
export function buildUsage(entry, options = {}) {
  const usage = createUsage();
  const values = options.values || valuesOf(entry);
  const content = (options.content ?? contentOf(entry)).trim();
  const host = hostTag(entry);
  usage.addImport('@angular/core', 'Component');
  importEntry(usage, entry, options);
  addFormControl(usage, entry);
  const emitted = emittedInputs(entry, values, host.attribute);
  emitted.forEach(({ input, value }) => {
    const attribute = bindInput(usage, entry, input, value);
    if (attribute) usage.attributes.push(attribute);
  });
  const isAttributeBound = emitted.some(({ input }) => input.name === host.attribute);
  addOutputHandlers(usage, entry);
  const external = SITE.externalElements[host.tag];
  if (external) usage.addComponent(external.name, external.module);
  findContentEntries(entry, content).forEach((match) => importEntry(usage, match, options));
  // A bound `[acmeFoo]` also matches the selector, so the bare attribute shows only when it is not bound.
  return { ...usage, tag: host.tag, tagAttribute: host.attribute && !isAttributeBound ? host.attribute : null, content };
}

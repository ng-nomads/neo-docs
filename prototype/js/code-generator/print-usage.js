// @ts-check
/* Prints the usage as an HTML template and as a standalone host component (PLAN section 7.6). */

/** The usage template. More than two attributes go on their own lines. */
import { hostClassName, kebabCase } from './code-names.js';
import { buildUsage } from './usage-model.js';
import { LIB } from '../core/library-state.js';

/**
 * Prints the usage of a component as an HTML template.
 *
 * @param {Entry} entry
 * @param {string} [indent] Text put before every line.
 * @param {{ usage?: any, values?: Record<string, any>, content?: string, importInternal?: (entry: Entry) => string }} [options]
 * @returns {string}
 */
export function htmlFor(entry, indent = '', options = {}) {
  const usage = options.usage || buildUsage(entry, options);
  const open = usage.tagAttribute ? `${usage.tag} ${usage.tagAttribute}` : usage.tag;
  const attributes = usage.attributes;
  const openTag = attributes.length > 2
    ? `${indent}<${open}\n${attributes.map((attribute) => `${indent}  ${attribute}`).join('\n')}>`
    : `${indent}<${open}${attributes.map((attribute) => ' ' + attribute).join('')}>`;
  if (!usage.content) return `${openTag}</${usage.tag}>`;
  const body = usage.content.split('\n').map((line) => `${indent}  ${line}`).join('\n');
  return `${openTag}\n${body}\n${indent}</${usage.tag}>`;
}

/** Text in a TypeScript template literal: a backtick, a backslash or `${` must not end it (C9). */
const escapeTemplateLiteral = (text) => text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/** `@angular/core` first, other packages next, the library last. */
function importLines(usage) {
  const rank = (module) => (module === '@angular/core' ? 0 : module === LIB.name || module.startsWith(`${LIB.name}/`) ? 2 : 1);
  return [...usage.imports.entries()]
    .sort(([first], [second]) => rank(first) - rank(second) || first.localeCompare(second))
    .map(([module, names]) => `import { ${[...names].join(', ')} } from '${module}';`)
    .join('\n');
}

/**
 * True when the TypeScript tab can be copied: every class it needs is in the public API (C5).
 *
 * @param {Entry} entry
 * @returns {boolean}
 */
export const isTypescriptCopyable = (entry) => buildUsage(entry).warnings.length === 0;

/**
 * The standalone host component for the current state.
 *
 * @param {Entry} entry
 * @param {{ usage?: any, values?: Record<string, any>, content?: string, importInternal?: (entry: Entry) => string }} [options]
 * @returns {string}
 */
export function typescriptFor(entry, options = {}) {
  const usage = buildUsage(entry, options);
  const host = hostClassName(entry);
  const warnings = [...usage.warnings, ...usage.notes].map((line) => `// ${line}\n`).join('');
  const fields = usage.fields.map((line) => `  ${line}`).join('\n');
  const body = [fields, ...usage.handlers].filter(Boolean).join('\n\n');
  const template = escapeTemplateLiteral(htmlFor(entry, '    ', { usage }));
  return `${warnings}${importLines(usage)}

@Component({
  selector: 'app-${kebabCase(host)}-demo',
  imports: [${usage.componentImports.join(', ')}],
  template: \`
${template}
  \`,
})
export class ${host}DemoComponent {${body ? '\n' + body + '\n' : ''}}
`;
}

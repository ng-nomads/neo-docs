/*
 * Prints an inline example as a real standalone component file: the imports the resolver found,
 * selector `neo-ex-<id>`, the html block as the template, the json data blocks and the ts members
 * as the class body. This is the file the preview compiles AOT, the compile check compiles with
 * strictTemplates, and the code viewer shows (copy-ready; the HTTP mocks are not in it).
 *
 * Also returns `lines`: for each line of the file, the md line it comes from, so a compiler error
 * in the file maps back to the md file.
 */
const { splitImports } = require('../resolve/read-typescript-names.cjs');

const pascal = (id) => id.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
const escapeTemplate = (text) => text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/** `import { A, B } from 'x';` lines, in the resolver order, with `Component` added to @angular/core. */
function importLines(imports) {
  const byModule = new Map([['@angular/core', new Set(['Component'])]]);
  imports.forEach((item) => {
    if (!byModule.has(item.from)) byModule.set(item.from, new Set());
    byModule.get(item.from).add(item.name);
  });
  const order = ['@angular/core', ...imports.map((item) => item.from)];
  return [...new Set(order)].map((from) => `import { ${[...byModule.get(from)].sort((a, b) => a.localeCompare(b)).join(', ')} } from '${from}';`);
}

/** The ts members without their import lines, with the md line of each kept line. */
function membersOf(typescript, ts) {
  if (!ts) return [];
  const { members } = splitImports(typescript, ts.text);
  const lines = members.split('\n').map((text, at) => ({ text: text.trimEnd(), line: ts.line + at }));
  while (lines.length && !lines[0].text.trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].text.trim()) lines.pop();
  return lines;
}

function dataLines(dataBlocks) {
  return dataBlocks.flatMap((item) => {
    const json = JSON.stringify(item.value, null, 2).split('\n');
    return json.map((text, at) => ({ text: at === 0 ? `readonly ${item.name} = ${text}` : text, line: item.line })).map((row, at, all) => (at === all.length - 1 ? { ...row, text: `${row.text};` } : row));
  });
}

/**
 * @param example     { id, line, html: { text, line }, ts: { text, line } | undefined, data: [{ name, value, line }] }
 * @param imports     the resolved imports [{ name, from, inTemplate }]
 * Returns { code, lines, className, selector }.
 */
function printExample(typescript, example, imports) {
  const className = `${pascal(example.id)}Example`;
  const selector = `neo-ex-${example.id}`;
  const rows = [];
  const add = (text, line = example.line) => rows.push({ text, line });
  importLines(imports).forEach((text) => add(text));
  add('');
  add('@Component({');
  add(`  selector: '${selector}',`);
  const templateImports = imports.filter((item) => item.inTemplate).map((item) => item.name);
  if (templateImports.length) add(`  imports: [${templateImports.join(', ')}],`);
  add('  template: `');
  escapeTemplate(example.html.text).split('\n').forEach((text, at) => add(text ? `    ${text}` : '', example.html.line + at));
  add('  `,');
  add('})');
  add(`export class ${className} {`);
  const body = [...dataLines(example.data), ...(example.data.length && example.ts ? [{ text: '', line: example.line }] : []), ...membersOf(typescript, example.ts)];
  body.forEach((row) => add(row.text ? `  ${row.text}` : '', row.line));
  add('}');
  return { code: `${rows.map((row) => row.text).join('\n')}\n`, lines: rows.map((row) => row.line), className, selector };
}

module.exports = { printExample };

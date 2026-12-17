/**
 * The markdown of one component or directive for AI tools: import, selector, inputs, outputs, slots,
 * types and an example. Everything comes from the extracted data (library.json, inventory.json).
 */
const { findTypes, printType } = require('./type-text.cjs');

const oneLine = (text) => String(text).replace(/\s+/g, ' ').trim();
/** A doc text below a list line: the next lines stay part of the list line. */
const indented = (text) => text.trim().split('\n').join('\n  ');
const withDoc = (line, doc) => (doc ? `${line}: ${indented(doc)}` : line);
const codeBlock = (language, code) => `\`\`\`${language}\n${code.trimEnd()}\n\`\`\``;

/** "required", "two-way", "deprecated" in brackets after the name, or nothing. */
function marksOf(member) {
  const marks = [member.required && 'required', member.kind === 'model' && 'two-way', member.deprecated && 'deprecated'].filter(Boolean);
  return marks.length ? ` (${marks.join(', ')})` : '';
}

function inputLine(input) {
  const value = input.default === undefined ? '' : ` = ${oneLine(input.default)}`;
  const options = (input.options || []).length ? ` Values: ${input.options.map((option) => `\`${JSON.stringify(option)}\``).join(', ')}.` : '';
  return `${withDoc(`- \`${input.name}: ${oneLine(input.type)}${value}\`${marksOf(input)}`, input.doc)}${options}`;
}

const outputLine = (output) => withDoc(`- \`${output.name}: ${oneLine(output.type)}\`${marksOf(output)}`, output.doc);
const slotLine = (slot) => `- ${slot.select && slot.select !== '*' ? `\`${slot.select}\`` : 'Default slot'}`;
const queryLine = (query) => `- \`${query.selector || query.predicate}\`${query.required ? ' (required)' : ''}`;

/** A section with its heading, or nothing when it has no lines. */
const section = (heading, title, lines) => (lines.length ? [`${heading} ${title}`, lines.join('\n')] : []);

function factsOf(entry) {
  return [
    `- Import: \`import { ${entry.exportName} } from '${entry.importFrom}';\``,
    `- Selector: \`${oneLine(entry.selector)}\``,
    `- Kind: ${entry.kind}`,
    ...(entry.isFormControl ? ['- Form control: use it with `formControl`, `formControlName` or `ngModel`'] : []),
    ...(entry.deprecated ? ['- Deprecated: do not use it in new code'] : []),
  ].join('\n');
}

/** The written examples after the first one: title, description and template. */
function moreExamples(heading, examples) {
  if (!examples.length) return [];
  const blocks = examples.map((example) => [`${heading}# ${example.title}`, example.description, example.html ? codeBlock('html', example.html) : codeBlock('ts', example.code)].filter(Boolean).join('\n\n'));
  return [`${heading} More examples`, ...blocks];
}

/**
 * @param entry   the library.json entry
 * @param options { typeIndex, example: { code, isWritten }, otherExamples, level (of the first heading) }
 */
function componentText(entry, { typeIndex, example, otherExamples = [], level = 1 }) {
  const heading = '#'.repeat(level + 1);
  const outputs = entry.outputs.filter((output) => !output.fromModel);
  const types = findTypes(typeIndex, [...entry.inputs, ...outputs].map((member) => member.type));
  return `${[
    `${'#'.repeat(level)} ${entry.exportName}`,
    ...(entry.doc ? [entry.doc.trim()] : []),
    factsOf(entry),
    ...section(heading, 'Inputs', entry.inputs.map(inputLine)),
    ...section(heading, 'Outputs', outputs.map(outputLine)),
    ...section(heading, 'Content slots', entry.slots.map(slotLine)),
    ...section(heading, 'Content children', entry.contentQueries.map(queryLine)),
    ...(types.length ? [`${heading} Types`, codeBlock('ts', types.map(printType).join('\n\n'))] : []),
    `${heading} Example`,
    ...(example.isWritten ? [] : ['Generated from the API. Replace the sample values.']),
    codeBlock('ts', example.code),
    ...moreExamples(heading, otherExamples),
  ].join('\n\n')}\n`;
}

module.exports = { componentText, oneLine };

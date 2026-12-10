/*
 * Groups the blocks of one markdown file into examples.
 *
 *   ```html example             starts an example. Title = nearest heading above it.
 *                               Description = the prose between that heading (or the last example) and it.
 *   ```ts example               class members of the current example (optional, one per example).
 *   ```ts example file="./x.ts" a full standalone component file; an example of its own.
 *   ```json example name="users"  a data member `users` of the current example.
 *   ```json mock="GET /api/users" delay=600 status=500   an HTTP mock of the current example.
 *
 * A data or mock block with no example above it in its section is shared by every example in the file.
 * A heading ends the current example.
 */
const { parseFenceInfo } = require('./read-blocks.cjs');

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const MOCK = /^(GET|POST|PUT|PATCH|DELETE|HEAD)\s+(\S+)$/i;

/** The role of a code block: html, ts, file, data, mock, or null for an ordinary code block. */
function roleOf(fenceText) {
  const { lang, flags, attrs } = parseFenceInfo(fenceText);
  const isExample = flags.includes('example');
  if (lang === 'json' && attrs.mock !== undefined) return { role: 'mock', attrs };
  if (!isExample) return { role: null, attrs };
  if (lang === 'html') return { role: 'html', attrs };
  if (lang === 'ts' || lang === 'typescript') return { role: attrs.file ? 'file' : 'ts', attrs };
  if (lang === 'json') return { role: 'data', attrs };
  return { role: 'unknown', attrs, lang };
}

const toInteger = (text) => (text === undefined ? undefined : Number.parseInt(text, 10));

function makeMock(block, attrs, problem) {
  const match = MOCK.exec(attrs.mock.trim());
  if (!match) return problem(block.line - 1, `mock="${attrs.mock}" must be "<METHOD> <url>", for example mock="GET /api/users"`);
  const mock = { method: match[1].toUpperCase(), url: match[2], line: block.line - 1, text: block.text, file: attrs.file };
  for (const key of ['delay', 'status']) {
    const value = toInteger(attrs[key]);
    if (attrs[key] !== undefined && !(value >= 0)) return problem(block.line - 1, `${key}="${attrs[key]}" must be a whole number`);
    if (value !== undefined) mock[key] = value;
  }
  return mock;
}

function makeData(block, attrs, problem) {
  if (!attrs.name || !IDENTIFIER.test(attrs.name)) return problem(block.line - 1, 'a json example block needs name="<member name>", for example name="users"');
  return { name: attrs.name, line: block.line - 1, text: block.text, file: attrs.file };
}

function groupExamples(blocks, fileLabel) {
  const examples = [];
  const shared = { data: [], mocks: [] };
  const problems = [];
  const problem = (line, message) => { problems.push({ level: 'error', file: fileLabel, line, message }); return null; };
  let title = null;
  let prose = [];
  let current = null;
  const start = (kind, block, extra) => {
    current = { kind, title, description: prose.join('\n\n').trim(), line: block.line - 1, data: [], mocks: [], ...extra };
    examples.push(current);
    prose = [];
  };
  for (const block of blocks) {
    if (block.type === 'heading') { title = block.text; prose = []; current = null; continue; }
    if (block.type === 'prose') { prose.push(block.text); continue; }
    const { role, attrs, lang } = roleOf(block.info);
    if (!block.closed) problem(block.line - 1, 'this code block has no closing fence');
    if (role === 'html') start('inline', block, { html: { text: block.text, line: block.line } });
    else if (role === 'file') start('file', block, { file: attrs.file });
    else if (role === 'ts') {
      if (!current || current.kind !== 'inline') problem(block.line - 1, 'a ts example block must follow an html example block in the same section');
      else if (current.ts) problem(block.line - 1, 'this example already has a ts example block');
      else current.ts = { text: block.text, line: block.line };
    } else if (role === 'data' || role === 'mock') {
      const parsedBlock = role === 'data' ? makeData(block, attrs, problem) : makeMock(block, attrs, problem);
      const target = current || shared;
      if (parsedBlock) target[role === 'data' ? 'data' : 'mocks'].push(parsedBlock);
    } else if (role === 'unknown') problem(block.line - 1, `"${lang} example" is not an example block; use html, ts or json`);
  }
  return { examples, shared, problems };
}

module.exports = { groupExamples, roleOf };

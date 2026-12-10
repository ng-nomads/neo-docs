/*
 * Builds the examples data from the examples files: ids, resolved imports, the components each one
 * uses, and the problems (errors and warnings, each with md file and line). Fully offline.
 */
const { loadAngularCompiler } = require('../resolve/load-angular-compiler.cjs');
const { buildSelectorIndex } = require('../resolve/selector-index.cjs');
const { createTemplateReader } = require('../resolve/read-template-usage.cjs');
const { analyzeCode } = require('../resolve/typescript-scope.cjs');
const { extractTimer: timer } = require('../../../profile/phase-timer.cjs');
const { resolveExample } = require('../resolve/resolve-example.cjs');
const { readFileExample } = require('./read-file-example.cjs');
const { rootComponentOf } = require('./seed-samples.cjs');
const { rootSignature } = require('./lint-examples.cjs');
const { fileBaseOf } = require('./attach-doc-files.cjs');
const { printExample } = require('../generate/print-example.cjs');
const fs = require('fs');

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'example';

/** Shared data and mocks of the file, then the example's own (the example wins on the same name or request). */
function mergeBlocks(shared, own) {
  const byName = new Map([...shared.data, ...own.data].map((item) => [item.name, item]));
  const byRequest = new Map([...shared.mocks, ...own.mocks].map((item) => [`${item.method} ${item.url}`, item]));
  return { data: [...byName.values()], mocks: [...byRequest.values()] };
}

const withoutLine = ({ line, ...rest }) => rest;

/** The component file of the example: printed for an inline example, read for a file example. */
function codeOf(tools, example, blocks, built) {
  if (example.kind === 'file') {
    const code = fs.existsSync(example.filePath) ? fs.readFileSync(example.filePath, 'utf8') : '';
    return { code, codeLines: null, className: built.className, selector: built.selector };
  }
  const printed = printExample(tools.typescript, { ...example, data: blocks.data }, built.resolved.imports);
  return { code: printed.code, codeLines: printed.lines, className: printed.className, selector: printed.selector };
}

function inputsOfEntry(entries) {
  const byId = new Map(entries.map((entry) => [entry.id, entry.inputs]));
  return (entryId) => byId.get(entryId) || [];
}

function ownerSlugOf(doc, entriesByClass) {
  return doc.owner.kind === 'component' ? fileBaseOf(entriesByClass.get(doc.owner.className).path) : slug(doc.name);
}

/** Gives every example an id that is unique and safe as an element name part: `text-input-read-write-field`. */
function assignIds(docFiles, entriesByClass) {
  const used = new Set();
  docFiles.forEach((doc) => doc.examples.forEach((example) => {
    const base = `${ownerSlugOf(doc, entriesByClass)}-${slug(example.title)}`;
    let id = base;
    for (let count = 2; used.has(id); count += 1) id = `${base}-${count}`;
    used.add(id);
    example.id = id;
  }));
}

function readCode(tools, docFiles) {
  const sources = [];
  docFiles.forEach((doc) => doc.examples.filter((example) => example.ts).forEach((example) => {
    sources.push({ key: example.id, text: example.ts.text, line: example.ts.line, label: doc.label });
  }));
  return timer.measure('examples > example program', () => analyzeCode(tools.typescript, tools.repoRoot, tools.library, sources));
}

function buildInline(tools, doc, example, codeResults) {
  const usage = tools.reader.readTemplate(example.html.text, doc.label, example.html.line);
  const code = codeResults.get(example.id) || null;
  const resolved = resolveExample(usage, code, tools.library.packageName);
  const root = rootComponentOf(tools.compiler, tools.index, usage.nodes);
  const members = new Map(code ? code.memberValues : []);
  return {
    resolved,
    nodes: usage.nodes,
    members,
    root: root ? { entryId: root.entryId, signature: rootSignature(root.element, example.html.text) } : null,
  };
}

function buildFile(tools, doc, example) {
  const read = readFileExample(tools.typescript, example.filePath);
  if (read.problem) return { resolved: { imports: [], uses: [], pipes: [], problems: [{ level: 'error', file: doc.label, line: example.line, message: `${example.file}: ${read.problem}` }] } };
  const usage = tools.reader.readTemplate(read.template, example.file, read.templateLine);
  const resolved = resolveExample({ ...usage, problems: [] }, null, tools.library.packageName);
  return { resolved: { ...resolved, imports: [] }, className: read.className, selector: read.selector };
}

function toRecord(tools, doc, example, built) {
  const blocks = mergeBlocks(doc.shared, example);
  const owner = doc.owner.kind === 'component'
    ? { kind: 'component', entryId: tools.entriesByClass.get(doc.owner.className).id }
    : { kind: 'pattern', patternId: slug(doc.name), group: doc.owner.group };
  return {
    id: example.id,
    title: example.title,
    description: example.description,
    descriptionHtml: example.description ? tools.renderMarkdown(example.description).html : '',
    file: doc.label,
    line: example.line,
    owner,
    kind: example.kind,
    html: example.html ? example.html.text : null,
    ts: example.ts ? example.ts.text : null,
    sourceFile: example.kind === 'file' ? example.file : undefined,
    sourcePath: example.kind === 'file' ? example.filePath : undefined,
    ...codeOf(tools, example, blocks, built),
    data: blocks.data.map(withoutLine),
    mocks: blocks.mocks.map(withoutLine),
    imports: built.resolved.imports,
    uses: built.resolved.uses,
    pipes: built.resolved.pipes,
  };
}

/**
 * @param tools  { repoRoot, typescript, entries, pipes, library: { packageName, exports, hiddenClasses }, renderMarkdown, scopeEntries }
 * Returns { records, built: Map id -> { nodes, members, root }, problems }.
 */
function buildExamples(tools, docFiles) {
  const { compiler } = loadAngularCompiler(tools.repoRoot);
  const index = buildSelectorIndex(compiler, { entries: [...tools.entries, ...(tools.scopeEntries || [])], pipes: tools.pipes, packageName: tools.library.packageName });
  const all = { ...tools, compiler, index, reader: createTemplateReader(compiler, index, inputsOfEntry(tools.entries)), entriesByClass: new Map(tools.entries.map((entry) => [entry.className, entry])) };
  const problems = [...index.problems.map((message) => ({ level: 'warning', file: 'library', line: 0, message })), ...docFiles.flatMap((doc) => doc.problems)];
  assignIds(docFiles, all.entriesByClass);
  const codeResults = readCode(all, docFiles);
  const records = [];
  const built = new Map();
  docFiles.forEach((doc) => doc.examples.forEach((example) => {
    const result = example.kind === 'file' ? buildFile(all, doc, example) : buildInline(all, doc, example, codeResults);
    const record = toRecord(all, doc, example, result);
    record.data.forEach((item) => { if (result.members && item.value !== undefined) result.members.set(item.name, item.value); });
    problems.push(...result.resolved.problems);
    records.push(record);
    built.set(record.id, result);
  }));
  return { records, built, problems, compiler, index };
}

module.exports = { buildExamples, slug };

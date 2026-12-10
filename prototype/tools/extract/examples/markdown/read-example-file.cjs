/*
 * Reads one examples file (`*.examples.md`, or a README.md with example blocks):
 * front-matter, examples, shared data and mocks. JSON bodies and `file=` references are read and
 * checked here, so every later step works with parsed values.
 */
const fs = require('fs');
const path = require('path');
const { readBlocks } = require('./read-blocks.cjs');
const { groupExamples } = require('./group-examples.cjs');

/** Reads the JSON of a data or mock block: from `file=` (relative to the md file) or from the block. */
function loadJson(block, folder, problem) {
  let text = block.text;
  if (block.file) {
    const filePath = path.resolve(folder, block.file);
    if (!fs.existsSync(filePath)) return problem(block.line, `file "${block.file}" does not exist`);
    text = fs.readFileSync(filePath, 'utf8');
  }
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    return problem(block.line, `not valid JSON (${error.message})`);
  }
}

function loadBlocks(group, folder, problem) {
  const { data, mocks } = group;
  data.forEach((item) => { item.value = loadJson(item, folder, problem); delete item.text; });
  mocks.forEach((item) => { item.body = loadJson(item, folder, problem); delete item.text; });
  const seen = new Set();
  data.forEach((item) => {
    if (seen.has(item.name)) problem(item.line, `data name "${item.name}" is used twice`);
    seen.add(item.name);
  });
}

function readFrontMatter(yamlText, yamlLine, parseYaml, problem) {
  if (yamlText === null) return {};
  try {
    const fields = parseYaml(yamlText);
    if (fields && typeof fields === 'object' && !Array.isArray(fields)) return fields;
    problem(yamlLine, 'front-matter must be a YAML map');
  } catch (error) {
    problem(yamlLine, `front-matter is not valid YAML (${error.message.split('\n')[0]})`);
  }
  return {};
}

/** The name of the file without `.examples.md` / `.md`: `profile-form.examples.md` -> `profile-form`. */
const baseNameOf = (filePath) => path.basename(filePath).replace(/(\.examples)?\.md$/, '');

/**
 * @param filePath   absolute path
 * @param label      the path to print in messages (relative to the config or library)
 * @param parseYaml  `(text) => value`
 */
function readExampleFile(filePath, label, parseYaml) {
  const source = fs.readFileSync(filePath, 'utf8');
  const folder = path.dirname(filePath);
  const { blocks, yamlText, yamlLine } = readBlocks(source);
  const grouped = groupExamples(blocks, label);
  const problems = grouped.problems;
  const problem = (line, message) => { problems.push({ level: 'error', file: label, line, message }); return null; };
  const frontMatter = readFrontMatter(yamlText, yamlLine, parseYaml, problem);
  const firstHeading = blocks.find((block) => block.type === 'heading' && block.level === 1);
  loadBlocks(grouped.shared, folder, problem);
  grouped.examples.forEach((example) => {
    loadBlocks(example, folder, problem);
    if (!example.title) example.title = frontMatter.title || (firstHeading && firstHeading.text) || baseNameOf(filePath);
    if (example.kind === 'file') {
      example.filePath = path.resolve(folder, example.file);
      if (!fs.existsSync(example.filePath)) problem(example.line, `file "${example.file}" does not exist`);
    }
  });
  return {
    path: filePath,
    label,
    name: baseNameOf(filePath),
    folder,
    frontMatter,
    title: frontMatter.title || (firstHeading && firstHeading.text) || baseNameOf(filePath),
    examples: grouped.examples,
    shared: grouped.shared,
    problems,
  };
}

module.exports = { readExampleFile, baseNameOf };

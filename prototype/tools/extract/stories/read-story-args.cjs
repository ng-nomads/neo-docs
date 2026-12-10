/*
 * Stories as a source of sample values (PLAN.md 2.5, decision 11.3). For a class that has a
 * `*.stories.ts` file in its folder (`component: <Class>` in the meta), reads statically:
 *   - args: the meta `args`, then the args of the `Playground` story (else the first story with args);
 *   - content: the plain content of the component element in that story's `render` template, when
 *     the template is a plain string and the content has no binding.
 * Values that the evaluator cannot read, values for unknown inputs and values outside the options
 * of an input are left out. The result is a base under the docs file args.
 */
const path = require('path');
const { createEvaluator, SKIP } = require('./evaluate-literal.cjs');
const { readStorySource } = require('./story-source.cjs');
const { readFolderNames } = require('../select/skip-folders.cjs');

const PLAYGROUND = 'Playground';

function readObjectProperty(typescript, objectNode, key) {
  if (!objectNode || !typescript.isObjectLiteralExpression(objectNode)) return null;
  const property = objectNode.properties.find((candidate) => candidate.name && candidate.name.getText() === key);
  if (!property) return null;
  if (typescript.isPropertyAssignment(property)) return property.initializer;
  return typescript.isMethodDeclaration(property) || typescript.isArrowFunction(property) ? property : null;
}

/** The meta object (`const meta = {…}` or `export default {…}`) and the exported story objects. */
function readStoryFile(typescript, sourceFile, evaluator) {
  const stories = [];
  let meta = null;
  sourceFile.statements.forEach((statement) => {
    if (typescript.isExportAssignment(statement)) {
      const target = statement.expression;
      meta = typescript.isIdentifier(target) ? evaluatorNode(evaluator, target.text) : target;
    }
    const isExported = typescript.isVariableStatement(statement) && (statement.modifiers || []).some((modifier) => modifier.kind === typescript.SyntaxKind.ExportKeyword);
    if (!isExported) return;
    statement.declarationList.declarations.forEach((declaration) => stories.push({ name: declaration.name.getText(), node: unwrapObject(typescript, declaration.initializer) }));
  });
  return { meta: unwrapObject(typescript, meta), stories: stories.filter((story) => story.node) };
}

const evaluatorNode = (evaluator, name) => evaluator.constants.get(name) || null;

function unwrapObject(typescript, node) {
  let current = node;
  while (current && (typescript.isAsExpression(current) || typescript.isSatisfiesExpression(current) || typescript.isParenthesizedExpression(current))) current = current.expression;
  return current && typescript.isObjectLiteralExpression(current) ? current : null;
}

/** The template string of `render: (args) => ({ template: \`…\` })`, when it has no expression. */
function readRenderTemplate(typescript, storyNode) {
  const render = readObjectProperty(typescript, storyNode, 'render');
  let found = null;
  const visit = (node) => {
    if (found) return;
    if (typescript.isPropertyAssignment(node) && node.name.getText() === 'template' && typescript.isNoSubstitutionTemplateLiteral(node.initializer)) found = node.initializer.text;
    else typescript.forEachChild(node, visit);
  };
  if (render) visit(render);
  return found;
}

/** The plain content of the first `<tag …>content</tag>`; null when it has a binding or a block. */
function plainContentOf(template, tag) {
  if (!template || !tag) return null;
  const match = template.match(new RegExp(`<${tag}(?=[\\s>/])[^>]*>([\\s\\S]*?)</${tag}>`));
  const content = match ? match[1].trim() : '';
  if (!content || /\{\{|@\w|\s[[(*#]|<ng-|\bng[A-Z]/.test(content)) return null;
  return content;
}

const CONTROL_TYPES = { number: 'number', boolean: 'boolean', text: 'string' };

/** True when the value has the JS type of the input control: "10MB" does not fit a number control. */
function fitsControl(input, value) {
  const expected = CONTROL_TYPES[input.control];
  return !expected || value === null || typeof value === expected;
}

/** Keeps the values that fit an input: a known name, its control type, an allowed option, an enum member of its enum. */
function fitValues(values, inputs) {
  const byName = new Map(inputs.map((input) => [input.name, input]));
  const result = {};
  Object.entries(values).forEach(([name, value]) => {
    const input = byName.get(name);
    if (!input || value === undefined || value === SKIP) return;
    const isEnumRef = value && typeof value === 'object' && 'enumRef' in value;
    const fitted = isEnumRef ? (input.enumName === value.enumRef ? value.key : undefined) : value;
    if (fitted === undefined || !fitsControl(input, fitted) || (input.options && !input.options.includes(fitted))) return;
    if (fitted && typeof fitted === 'object' && JSON.stringify(fitted).includes('"enumRef"')) return;
    result[name] = fitted;
  });
  return result;
}

function readOneFile(typescript, file, className) {
  const sourceFile = readStorySource(typescript, file);
  const evaluator = createEvaluator(typescript, sourceFile);
  const { meta, stories } = readStoryFile(typescript, sourceFile, evaluator);
  const component = readObjectProperty(typescript, meta, 'component');
  if (!component || component.getText() !== className) return null;
  const story = stories.find((candidate) => candidate.name === PLAYGROUND) || stories.find((candidate) => readObjectProperty(typescript, candidate.node, 'args'));
  const evaluateArgs = (node) => {
    const value = evaluator.evaluate(readObjectProperty(typescript, node, 'args'));
    return value && value !== SKIP && typeof value === 'object' ? value : {};
  };
  return { metaArgs: evaluateArgs(meta), storyArgs: story ? evaluateArgs(story.node) : {}, template: story ? readRenderTemplate(typescript, story.node) : null, story: story ? story.name : null };
}

/**
 * @param typescript the TypeScript of the library
 * @param folder     the folder of the component file
 * Returns { args, content, story } or null when no story file names the class.
 */
function readStoryArgs(typescript, folder, className, inputs, tag) {
  const files = readFolderNames(folder).filter((name) => name.endsWith('.stories.ts')).sort();
  for (const name of files) {
    const found = readOneFile(typescript, path.join(folder, name), className);
    if (found) return { args: { ...fitValues(found.metaArgs, inputs), ...fitValues(found.storyArgs, inputs) }, content: plainContentOf(found.template, tag), story: found.story };
  }
  return null;
}

module.exports = { readStoryArgs, fitValues, plainContentOf, readStoryFile, readObjectProperty };

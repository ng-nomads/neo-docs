/**
 * The lint worker: a child process with the library root as its working folder. The library's
 * ESLint config resolves paths (parserOptions.project, for example) from the working folder, so
 * ESLint must run there, not in the neo-docs process. The worker keeps one ESLint object, so a
 * lint after the first one takes some milliseconds, not seconds (the TypeScript program stays).
 * Messages (lint-client.cjs sends them):
 *   { id, kind: 'lint', targets: [file or glob] }  ->  { id, results }  (ESLint result shape)
 *   { id, kind: 'format', file, text }             ->  { id, text, steps }
 *   any failure                                    ->  { id, error }
 */
const path = require('path');
const { formatText } = require('../format/format-file.cjs');

const options = JSON.parse(process.argv[2]);
const libraryModule = (name) => require(require.resolve(name, { paths: [process.cwd()] }));
const { ESLint } = libraryModule('eslint');
const configFile = options.configFile ? { overrideConfigFile: path.resolve(options.configFile) } : {};
const linter = new ESLint({ cwd: process.cwd(), cache: true, cacheLocation: options.cacheLocation, cacheStrategy: 'content', errorOnUnmatchedPattern: false, ...configFile });
let formatTools = null;

/** Only the fields neo-docs reads: the reply stays small. */
const shortResult = (result) => ({
  filePath: result.filePath,
  messages: result.messages.map(({ line, column, ruleId, severity, message, fatal }) => ({ line, column, ruleId, severity, message, fatal })),
});

function loadFormatTools() {
  if (formatTools) return formatTools;
  let prettier = null;
  try {
    prettier = libraryModule('prettier');
  } catch {
    prettier = null;
  }
  formatTools = { prettier, fixer: new ESLint({ cwd: process.cwd(), fix: true, ...configFile }) };
  return formatTools;
}

async function answer(request) {
  if (request.kind === 'lint') {
    const results = await linter.lintFiles(request.targets);
    return { results: results.map(shortResult) };
  }
  if (request.kind === 'format') return formatText(loadFormatTools(), request.file, request.text);
  throw new Error(`unknown request ${request.kind}`);
}

process.on('message', (request) => {
  answer(request)
    .then((reply) => process.send({ id: request.id, ...reply }))
    .catch((error) => process.send({ id: request.id, error: error.message }));
});

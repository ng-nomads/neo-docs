/**
 * Reads the errors of an Angular (esbuild) build from its output and gives each one a file and a
 * line the author can open, like `neo-docs check`:
 * - an error in a generated example component (preview/generated/examples/<id>.ts) goes back to
 *   its md file and line, through the example's `codeLines` in library.json;
 * - an error in a library file is shown relative to the library root;
 * - any other file is shown relative to the neo-docs folder.
 * Output form (NO_COLOR):
 *   ✘ [ERROR] TS2322: Type 'number' is not assignable to type 'string'. [plugin angular-compiler]
 *       ../../my-library/lib/button.component.ts:81:20:
 */
const fs = require('fs');
const path = require('path');

const ERROR_LINE = /^\s*✘ \[ERROR\] (.*?)(?: \[plugin [^\]]+\])?\s*$/;
const PLACE_LINE = /^\s+(\S.*?):(\d+):(\d+):\s*$/;

/** Collects error blocks from output lines. */
function createErrorReader() {
  const errors = [];
  let last = null;
  return {
    read(line) {
      const error = line.match(ERROR_LINE);
      if (error) { last = { message: error[1], file: '', line: 0, column: 0 }; errors.push(last); return; }
      const place = line.match(PLACE_LINE);
      if (place && last && !last.file) Object.assign(last, { file: place[1], line: Number(place[2]), column: Number(place[3]) });
    },
    errors: () => errors,
  };
}

function readExamples(dataFile) {
  try { return JSON.parse(fs.readFileSync(dataFile, 'utf8')).examples || []; } catch { return []; }
}

/**
 * @param errors from createErrorReader (paths relative to `buildDir`)
 * @param context { buildDir, generatedDir, libraryRoot, dataFile, baseDir }
 * @returns [{ file, line, column, message, level }]
 */
function placeErrors(errors, context) {
  const examples = new Map(readExamples(context.dataFile).map((example) => [example.id, example]));
  const examplesDir = path.join(context.generatedDir, 'examples');
  return errors.map((error) => {
    const absolute = error.file ? path.resolve(context.buildDir, error.file) : '';
    const placed = { file: error.file, line: error.line, column: error.column, message: error.message, level: 'error' };
    const example = absolute.startsWith(examplesDir + path.sep) ? examples.get(path.basename(absolute, '.ts')) : null;
    if (example && example.kind !== 'file') {
      const file = path.isAbsolute(example.file) ? path.relative(context.baseDir, example.file) : example.file;
      return { ...placed, file, line: (example.codeLines && example.codeLines[error.line - 1]) || example.line, column: 0 };
    }
    if (absolute.startsWith(context.libraryRoot + path.sep)) return { ...placed, file: path.relative(context.libraryRoot, absolute) };
    return absolute ? { ...placed, file: path.relative(context.baseDir, absolute) } : placed;
  });
}

const formatError = (error) => `${error.file || '(no file)'}:${error.line}${error.column ? `:${error.column}` : ''}: ${error.level}: ${error.message}`;

module.exports = { createErrorReader, placeErrors, formatError };

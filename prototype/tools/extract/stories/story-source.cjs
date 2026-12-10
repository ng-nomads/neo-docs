/*
 * Parses a stories file once. The group step (read-story-title.cjs) and the sample step
 * (read-story-args.cjs) read the same files, and the dev extract worker reads them again on each
 * run. The parse is kept by path and given back only while the file text is the same.
 */
const fs = require('fs');

const parsed = new Map();

/** The TypeScript source file of a stories file (parent nodes set). */
function readStorySource(typescript, file) {
  const text = fs.readFileSync(file, 'utf8');
  const kept = parsed.get(file);
  if (kept && kept.text === text && kept.typescript === typescript) return kept.sourceFile;
  const sourceFile = typescript.createSourceFile(file, text, typescript.ScriptTarget.Latest, true);
  parsed.set(file, { text, typescript, sourceFile });
  return sourceFile;
}

module.exports = { readStorySource };

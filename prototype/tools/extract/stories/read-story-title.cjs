/*
 * The Storybook title of a class, for the tree groups. Only the `title` of the default-export
 * meta object counts, read through the TypeScript AST: a `title:` in a story arg or in a
 * description is not the meta title. A title is a path when it has a `/`:
 * 'Enterprise Components/Navigation/Filter Presets' -> group ['Enterprise Components', 'Navigation'], name 'Filter Presets'.
 */
const path = require('path');
const { createEvaluator } = require('./evaluate-literal.cjs');
const { readStoryFile, readObjectProperty } = require('./read-story-args.cjs');
const { readStorySource } = require('./story-source.cjs');
const { readFolderNames } = require('../select/skip-folders.cjs');

/** Splits a title at "/". Returns null when it is not a path (no "/", or no name after it). */
function parseStoryTitle(title) {
  const segments = String(title).split('/').map((segment) => segment.trim()).filter(Boolean);
  if (!String(title).includes('/') || segments.length < 2) return null;
  return { path: segments.slice(0, -1), name: segments[segments.length - 1] };
}

/** The text of the meta `title`, or null. Reads string literals only. */
function readMetaTitle(typescript, file, className) {
  const sourceFile = readStorySource(typescript, file);
  const { meta } = readStoryFile(typescript, sourceFile, createEvaluator(typescript, sourceFile));
  const component = readObjectProperty(typescript, meta, 'component');
  if (!component || component.getText() !== className) return null;
  const title = readObjectProperty(typescript, meta, 'title');
  return title && typescript.isStringLiteralLike(title) ? title.text : null;
}

/** The `{ path, name }` of the story title of the class in the stories files of its folder, or null. */
function readStoryTitle(typescript, folder, className) {
  const files = readFolderNames(folder).filter((name) => name.endsWith('.stories.ts')).sort();
  for (const name of files) {
    const title = readMetaTitle(typescript, path.join(folder, name), className);
    if (title !== null) return parseStoryTitle(title);
  }
  return null;
}

module.exports = { readStoryTitle, parseStoryTitle, readMetaTitle };

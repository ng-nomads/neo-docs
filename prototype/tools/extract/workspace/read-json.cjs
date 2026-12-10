/*
 * Reads the JSON files of a workspace (angular.json, project.json, package.json, ng-package.json,
 * tsconfig). Angular and Nx accept comments and trailing commas in some of them, so both are removed
 * before JSON.parse. Strings stay as they are ("https://x" keeps its "//").
 * Also a small reader for the `packages:` list of pnpm-workspace.yaml (list form only).
 */
const fs = require('fs');

/** The text without comments and trailing commas; text in strings is kept. */
function stripComments(text) {
  let result = '';
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];
    if (char === '"') {
      const end = stringEnd(text, at);
      result += text.slice(at, end + 1);
      at = end;
    } else if (char === '/' && text[at + 1] === '/') {
      while (at < text.length && text[at] !== '\n') at += 1;
      result += '\n';
    } else if (char === '/' && text[at + 1] === '*') {
      const close = text.indexOf('*/', at + 2);
      at = close < 0 ? text.length : close + 1;
    } else result += char;
  }
  return result.replace(/,(\s*[}\]])/g, '$1');
}

/** The index of the quote that closes the string that starts at `start`. */
function stringEnd(text, start) {
  let at = start + 1;
  while (at < text.length && text[at] !== '"') at += text[at] === '\\' ? 2 : 1;
  return at;
}

/** The parsed file, or null when it does not exist. A file that does not parse stops with one sentence. */
function readJsonFile(file) {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  try {
    return JSON.parse(stripComments(text));
  } catch (error) {
    throw new Error(`${file} is not valid JSON (${error.message}).`);
  }
}

/** The `packages:` list of pnpm-workspace.yaml (`- 'packages/*'` lines), or null when the file is missing. */
function readPnpmPackages(file) {
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const start = lines.findIndex((line) => /^packages\s*:/.test(line));
  if (start < 0) return [];
  const patterns = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const match = line.match(/^\s*-\s*['"]?([^'"#]+?)['"]?\s*(#.*)?$/);
    if (match) patterns.push(match[1].trim());
  }
  return patterns;
}

module.exports = { readJsonFile, readPnpmPackages, stripComments };

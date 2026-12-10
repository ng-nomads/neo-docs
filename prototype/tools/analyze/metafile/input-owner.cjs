/*
 * Who owns an input of the esbuild metafile:
 * - a package: the part after the last `node_modules/` (nested and pnpm `.pnpm/<x>/node_modules/`
 *   paths too); `@scope/name` or `name`. The file is the rest of the path in the package;
 * - your code: any other file, as a path relative to the workspace;
 * - a component stylesheet (`angular:styles/component:css;<hash>;<file>`): your code, the component
 *   file with " (styles)";
 * - other virtual inputs (`angular:...`, `<runtime>`): "angular (generated)".
 * An absolute path never stays in the result: inside the workspace it becomes relative, outside it
 * keeps only its last two parts.
 */
const path = require('path');

const OWN = 'your code';
const GENERATED = 'angular (generated)';
const COMPONENT_STYLE = /^angular:styles\/component:[^;]*;[^;]*;(.+)$/;
const VIRTUAL = /^([a-z][\w-]*:(?![\\/])|<|\0)/i;
const MARK = 'node_modules/';

const toPosix = (file) => file.split('\\').join('/');

/**
 * A path that names no folder outside the workspace.
 * @param {string} file
 * @param {string} root the workspace folder (absolute)
 * @returns {string}
 */
function safePath(file, root) {
  const posix = toPosix(file);
  if (!path.isAbsolute(file) && !/^[a-z]:\//i.test(posix)) return posix.replace(/^\.\//, '');
  const relative = toPosix(path.relative(root, file));
  if (!relative.startsWith('../') && !path.isAbsolute(relative)) return relative;
  return `(outside)/${posix.split('/').slice(-2).join('/')}`;
}

/** The text with every absolute path in it made safe (virtual inputs can hold one). */
const safeText = (text, root) => text.replace(/(^|[;\s])((?:[a-z]:)?[\\/][^;\s]+)/gi, (whole, start, found) => start + safePath(found, root));

/**
 * @param {string} input an input path of the metafile
 * @param {string} root the workspace folder (absolute)
 * @returns {{ kind: 'package' | 'own' | 'generated', name: string, file: string }}
 */
function ownerOf(input, root) {
  const posix = toPosix(input);
  const at = posix.lastIndexOf(MARK);
  if (at >= 0) {
    const parts = posix.slice(at + MARK.length).split('/');
    const size = parts[0].startsWith('@') ? 2 : 1;
    return { kind: 'package', name: parts.slice(0, size).join('/'), file: parts.slice(size).join('/') };
  }
  const style = posix.match(COMPONENT_STYLE);
  if (style) return { kind: 'own', name: OWN, file: `${safePath(style[1], root)} (styles)` };
  if (VIRTUAL.test(posix)) return { kind: 'generated', name: GENERATED, file: safeText(posix.replace(/\0/g, ''), root) };
  return { kind: 'own', name: OWN, file: safePath(input, root) };
}

module.exports = { ownerOf, safePath, OWN, GENERATED };

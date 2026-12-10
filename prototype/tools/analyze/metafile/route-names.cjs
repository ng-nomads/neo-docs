/*
 * Route paths for lazy chunks, best effort. A lazy chunk starts at a file that another file loads
 * with `import('./x')` (the metafile has the import with kind dynamic-import and its `original`
 * text). In a routes file that call is in a route object, for example
 *   { path: 'settings', loadComponent: () => import('./settings-page').then((m) => m.SettingsPage) }
 * so the route path is the `path` of the object around the call, with the paths of the objects
 * around it (`children`) and the route of the file itself (a lazy routes file) in front.
 * No route found: the chunk shows its file name.
 */
const MAX_DEPTH = 6;

/** The index of the `{` that opens the object around `at`, or -1. */
function objectStart(text, at) {
  let depth = 0;
  for (let index = at - 1; index >= 0; index -= 1) {
    if (text[index] === '}') depth += 1;
    else if (text[index] === '{') {
      if (depth === 0) return index;
      depth -= 1;
    }
  }
  return -1;
}

/** The index of the `}` that closes the object that opens at `start`. */
function objectEnd(text, start) {
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    else if (text[index] === '}' && --depth === 0) return index;
  }
  return text.length;
}

/** The `path` of the object (its own key, not one of an object in it), or null. */
function ownPath(body) {
  let flat = body;
  for (let before = ''; before !== flat;) { before = flat; flat = flat.replace(/\{[^{}]*\}/g, ''); }
  const match = flat.match(/(?:^|[,\s])path\s*:\s*(['"`])([^'"`]*)\1/);
  return match ? match[2] : null;
}

/** The route paths of the objects around a position, outer first. */
function pathsAround(text, at) {
  const paths = [];
  for (let start = objectStart(text, at), depth = 0; start >= 0 && depth < MAX_DEPTH; start = objectStart(text, start), depth += 1) {
    const own = ownPath(text.slice(start + 1, objectEnd(text, start)));
    if (own !== null) paths.unshift(own);
  }
  return paths;
}

/** "/a/b" from parts; empty parts are left out; no part gives "/". */
const joinRoute = (parts) => `/${parts.filter(Boolean).join('/')}`.replace(/\/+/g, '/');

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @param {{ inputs: Record<string, any> }} metafile
 * @param {(input: string) => string | null} readSource the text of an input file, or null
 * @returns {Map<string, string>} the input that a dynamic import loads -> its route path
 */
function routesOfInputs(metafile, readSource) {
  const found = new Map();
  const loads = [];
  Object.entries(metafile.inputs).forEach(([importer, input]) => (input.imports || [])
    .filter((item) => item.kind === 'dynamic-import' && item.original && !item.external)
    .forEach((item) => loads.push({ importer, target: item.path, original: item.original })));
  const parts = new Map();
  loads.forEach(({ importer, target, original }) => {
    const text = readSource(importer);
    if (!text) return;
    const call = text.search(new RegExp(`import\\(\\s*(['"\`])${escapeRegExp(original)}\\1\\s*\\)`));
    if (call >= 0 && !parts.has(target)) parts.set(target, { importer, paths: pathsAround(text, call) });
  });
  /** The full route of a target: the route of its importer first (a lazy routes file). */
  const routeOf = (target, seen = new Set()) => {
    if (found.has(target)) return found.get(target);
    const entry = parts.get(target);
    if (!entry || seen.has(target)) return null;
    seen.add(target);
    const prefix = parts.has(entry.importer) ? routeOf(entry.importer, seen) || '' : '';
    const route = joinRoute([prefix, ...entry.paths]);
    found.set(target, route);
    return route;
  };
  [...parts.keys()].forEach((target) => routeOf(target));
  return found;
}

module.exports = { routesOfInputs, pathsAround, joinRoute };

/*
 * The optional `relations` block of the config: what the relation views show.
 *
 *   "relations": { "exclude": ["@angular/common", "@angular/core#ElementRef", "rxjs*", "*#Ng*"] }
 *
 * - exclude: patterns for external (package) items. They are hidden from the relation tree, the
 *   diagrams, the library map and the component page. Forms: `<package glob>` or
 *   `<package glob>#<name glob>`. `*` is a wildcard and it also crosses "/".
 *   A pattern never hides a declaration of the library itself.
 * - Default: `exclude: []`, so nothing is hidden.
 * With more than one library the block is allowed at the top level and in `libraries.settings.<package>`.
 * The lists of both are joined (union). Docs: docs/PLAN.md 4.r.
 */

const KNOWN = ['exclude'];

function fail(message) {
  throw new Error(`Config error: ${message}`);
}

/**
 * @param {unknown} raw    the `relations` value of the config
 * @param {string} where   the option path for the error line
 * @returns {{ exclude: string[] }}
 */
function readRelationsConfig(raw, where = 'relations') {
  if (raw === undefined) return { exclude: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(`${where} must be an object, for example { "exclude": ["@angular/common"] }.`);
  Object.keys(raw).filter((key) => !key.startsWith('$') && !KNOWN.includes(key))
    .forEach((key) => fail(`${where}.${key} is not a known option. Known options: ${KNOWN.join(', ')}.`));
  const list = raw.exclude === undefined ? [] : raw.exclude;
  if (!Array.isArray(list)) fail(`${where}.exclude must be a list of text patterns, for example ["@angular/common", "rxjs*", "@angular/core#ElementRef"].`);
  const wrong = list.find((pattern) => typeof pattern !== 'string' || !pattern.trim());
  if (wrong !== undefined) fail(`${where}.exclude must be a list of text patterns, and ${JSON.stringify(wrong)} is not a pattern.`);
  return { exclude: [...new Set(list.map((pattern) => pattern.trim()))] };
}

/** The top-level block and the block of one library, joined: the lists are a union. Undefined when neither is set. */
function mergeRelations(base, own) {
  if (base === undefined && own === undefined) return undefined;
  const first = readRelationsConfig(base, 'relations');
  const second = readRelationsConfig(own, 'libraries.settings.<package>.relations');
  return { exclude: [...new Set([...first.exclude, ...second.exclude])] };
}

module.exports = { readRelationsConfig, mergeRelations };

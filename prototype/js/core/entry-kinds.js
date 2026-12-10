// @ts-check
/*
 * The kinds of library entries and inventory declarations and their names, in the order the
 * search groups them. A kind that is not in this list still works: it gets a name from its id and
 * comes after the known kinds.
 */

const KINDS = [
  { id: 'component', one: 'Component', many: 'Components' },
  { id: 'directive', one: 'Directive', many: 'Directives' },
  { id: 'pipe', one: 'Pipe', many: 'Pipes' },
  { id: 'module', one: 'Module', many: 'Modules' },
  { id: 'service', one: 'Service', many: 'Services' },
  { id: 'token', one: 'Token', many: 'Tokens' },
  { id: 'guard', one: 'Guard', many: 'Guards' },
  { id: 'resolver', one: 'Resolver', many: 'Resolvers' },
  { id: 'interceptor', one: 'Interceptor', many: 'Interceptors' },
  { id: 'interface', one: 'Interface', many: 'Interfaces' },
  { id: 'type', one: 'Type', many: 'Types' },
  { id: 'enum', one: 'Enum', many: 'Enums' },
  { id: 'class', one: 'Class', many: 'Classes' },
  { id: 'function', one: 'Function', many: 'Functions' },
  { id: 'constant', one: 'Constant', many: 'Constants' },
  { id: 'guide', one: 'Guide', many: 'Guides' },
];

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The names of a kind: "Directive" and "Directives".
 *
 * @param {string} kind
 * @returns {{ id: string, one: string, many: string }}
 */
export function kindNames(kind) {
  return KINDS.find((known) => known.id === kind) || { id: kind, one: capital(kind), many: `${capital(kind)}s` };
}

/**
 * The rank of a kind in the search: the known kinds in list order, then the others.
 *
 * @param {string} kind
 * @returns {number}
 */
export function kindRank(kind) {
  const index = KINDS.findIndex((known) => known.id === kind);
  return index < 0 ? KINDS.length : index;
}

/**
 * Sorts kinds in search order, then by name.
 *
 * @param {string[]} kinds
 * @returns {string[]}
 */
export const sortKinds = (kinds) => [...kinds].sort((first, second) => kindRank(first) - kindRank(second) || first.localeCompare(second));

/**
 * The kinds that the entries have, in search order.
 *
 * @param {{ kind: string }[]} entries
 * @returns {string[]}
 */
export function kindsOf(entries) {
  return sortKinds([...new Set(entries.map((entry) => entry.kind))]);
}

/*
 * Two small files for the shell of a site with more than one library (docs/MULTI-LIBRARY.md 7.3, 7.4):
 * - `libraries/<slug>/search.js`: the search index of one library (about 5 % of library.js). The
 *   shell loads it only when the reader adds that library in the Library filter of the search, or
 *   when an old link (`#/<id>` with no library) must find its library. It sets
 *   `window.NEO_SEARCH[<slug>]` to one record per docs entry: id, kind, names, selector, group,
 *   access, status, entry point and a one-line summary.
 * - `nodes` in relations.json: the name, kind, access and import path of each end of a
 *   cross-library edge, so "Used by" from another library shows a name with no second file.
 */
const SEARCH_FILES = { script: 'search.js', global: 'NEO_SEARCH' };
const SUMMARY_LENGTH = 140;

/** The first paragraph of a doc comment as one short line. */
function summaryOf(doc) {
  const first = String(doc || '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim();
  return first.length > SUMMARY_LENGTH ? `${first.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : first;
}

/** One search record of a docs entry. Optional fields only when they mean something. */
function searchRecord(entry) {
  return {
    id: entry.id,
    kind: entry.kind,
    className: entry.className,
    ...(entry.title ? { title: entry.title } : {}),
    selector: entry.selector || '',
    category: entry.category || '',
    ...(entry.groupPath ? { groupPath: entry.groupPath } : {}),
    isPublic: !!entry.isPublic,
    ...(entry.deprecated ? { deprecated: true } : {}),
    ...(entry.importFrom ? { importFrom: entry.importFrom } : {}),
    ...(entry.entryPoint ? { entryPoint: entry.entryPoint } : {}),
    ...(entry.doc ? { summary: summaryOf(entry.doc) } : {}),
  };
}

/**
 * The text of `search.js` of one library.
 *
 * @param slug    the library slug
 * @param entries the docs entries of the library (library.json `entries`)
 */
function searchScript(slug, entries) {
  const records = entries.map(searchRecord);
  return `(window.${SEARCH_FILES.global} = window.${SEARCH_FILES.global} || {})[${JSON.stringify(slug)}] = ${JSON.stringify(records)};\n`;
}

/**
 * The nodes of the cross-library edges: site id -> { name, kind, isPublic, importFrom }.
 *
 * @param site      the result of run-site.cjs
 * @param relations the cross-library edges ({ from, to } with site ids)
 */
function relationNodes(site, relations) {
  const wanted = new Set(relations.flatMap((edge) => [edge.from, edge.to]));
  const nodes = {};
  site.libraries.forEach(({ library, result }) => {
    result.inventory.entities.forEach((entity) => {
      const siteId = `${library.slug}/${entity.id}`;
      if (!wanted.has(siteId)) return;
      nodes[siteId] = { name: entity.name, kind: entity.kind, isPublic: !!entity.isPublic, ...(entity.importFrom ? { importFrom: entity.importFrom } : {}) };
    });
  });
  return Object.fromEntries(Object.keys(nodes).sort().map((id) => [id, nodes[id]]));
}

module.exports = { searchScript, searchRecord, relationNodes, SEARCH_FILES };

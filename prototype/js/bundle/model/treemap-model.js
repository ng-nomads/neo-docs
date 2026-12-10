// @ts-check
/*
 * The levels of the treemap: all files -> one chunk (its packages) -> one package in the chunk
 * (its files). The zoom path names the open level: [], [chunk file], [chunk file, package name].
 * A level shows at most MAX_TILES tiles; the smallest rest is one "smaller files" tile. No DOM.
 */

/** @typedef {{ key: string, label: string, detail: string, value: number, kind: string, canOpen: boolean }} Tile */
/** @typedef {{ crumbs: { label: string, path: string[] }[], tiles: Tile[], total: number }} Level */

const MAX_TILES = 60;

/**
 * The tiles of a list, with the rest joined when there are too many.
 *
 * @param {Tile[]} tiles
 * @returns {Tile[]}
 */
function capTiles(tiles) {
  if (tiles.length <= MAX_TILES) return tiles;
  const rest = tiles.slice(MAX_TILES - 1);
  const value = rest.reduce((sum, tile) => sum + tile.value, 0);
  return [...tiles.slice(0, MAX_TILES - 1), { key: '', label: `${rest.length} smaller items`, detail: '', value, kind: 'rest', canOpen: false }];
}

/**
 * The text under a chunk name: initial or lazy, and its routes.
 *
 * @param {any} chunk
 * @returns {string}
 */
export const chunkDetail = (chunk) => [chunk.isInitial ? 'initial' : 'lazy', ...(chunk.routes || [])].join(' · ');

/**
 * The level of a zoom path. A path that names nothing gives the top level.
 *
 * @param {any} report the analysis (analyze.json)
 * @param {string[]} path
 * @returns {Level}
 */
export function treemapLevel(report, path) {
  const top = { label: 'All files', path: [] };
  const chunk = path.length ? report.chunks.find((item) => item.file === path[0]) : null;
  const part = chunk && path.length > 1 ? chunk.packages.find((item) => item.name === path[1]) : null;
  if (part) {
    return {
      crumbs: [top, { label: chunk.file, path: [chunk.file] }, { label: part.name, path: [chunk.file, part.name] }],
      tiles: capTiles(part.files.map((file) => ({ key: file.path, label: file.path, detail: part.name, value: file.raw, kind: part.kind, canOpen: false }))),
      total: part.raw,
    };
  }
  if (chunk) {
    return {
      crumbs: [top, { label: chunk.file, path: [chunk.file] }],
      tiles: capTiles(chunk.packages.map((item) => ({ key: item.name, label: item.name, detail: `${item.files.length} ${item.files.length === 1 ? 'file' : 'files'}`, value: item.raw, kind: item.kind, canOpen: true }))),
      total: chunk.raw,
    };
  }
  return {
    crumbs: [top],
    tiles: capTiles(report.chunks.map((item) => ({ key: item.file, label: item.file, detail: chunkDetail(item), value: item.raw, kind: item.isInitial ? 'initial' : 'lazy', canOpen: item.packages.length > 0 }))),
    total: report.totals.all.raw,
  };
}

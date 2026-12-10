// @ts-check
/*
 * Sorting of the Bundle page tables. Each table keeps its column and direction here, so a redraw
 * keeps the order. Numbers sort biggest first by default, text A to Z. No DOM.
 */

/** @typedef {{ key: string, isDown: boolean }} SortState */

/** The sort of each table: chunks, packages, inputs. */
const SORTS = /** @type {Record<string, SortState>} */ ({
  chunks: { key: 'raw', isDown: true },
  packages: { key: 'raw', isDown: true },
  inputs: { key: 'raw', isDown: true },
});

/**
 * The sort of a table.
 *
 * @param {string} table
 * @returns {SortState}
 */
export const sortOf = (table) => SORTS[table] || { key: 'raw', isDown: true };

/**
 * A click on a column: the same column turns the direction, another column starts with its default.
 *
 * @param {string} table
 * @param {string} key
 * @param {boolean} isNumber
 * @returns {SortState}
 */
export function toggleSort(table, key, isNumber) {
  const now = sortOf(table);
  SORTS[table] = now.key === key ? { key, isDown: !now.isDown } : { key, isDown: isNumber };
  return SORTS[table];
}

/**
 * A sorted copy of the rows. Same values keep their order (a stable sort).
 *
 * @template T
 * @param {T[]} rows
 * @param {SortState} sort
 * @returns {T[]}
 */
export function sortRows(rows, sort) {
  const sign = sort.isDown ? -1 : 1;
  return rows.map((row, index) => ({ row, index })).sort((a, b) => {
    const left = /** @type {any} */ (a.row)[sort.key];
    const right = /** @type {any} */ (b.row)[sort.key];
    const order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left ?? '').localeCompare(String(right ?? ''));
    return sign * order || a.index - b.index;
  }).map((item) => item.row);
}

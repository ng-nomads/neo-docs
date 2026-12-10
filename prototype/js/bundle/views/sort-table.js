// @ts-check
/*
 * A table whose column heads sort it. Each head is a button (keyboard: Tab, Enter or Space); the
 * sorted column has aria-sort. On a narrow screen the table scrolls sideways in its frame.
 */
import { esc } from '../../core/dom.js';
import { sortOf, sortRows } from '../model/table-sort.js';

/** @typedef {{ key: string, label: string, isNumber?: boolean, isText?: boolean, cell: (row: any) => string }} Column */

/** A numeric column aligns right, unless its cell is text (isText: it only sorts by a number). */
const alignClass = (column) => (column.isNumber && !column.isText ? ' class="num"' : '');

/** The head cell of one column. */
function headHtml(table, column) {
  const sort = sortOf(table);
  const isSorted = sort.key === column.key;
  const state = isSorted ? ` aria-sort="${sort.isDown ? 'descending' : 'ascending'}"` : '';
  const arrow = isSorted ? `<span class="ms sort-mark" aria-hidden="true">${sort.isDown ? 'arrow_downward' : 'arrow_upward'}</span>` : '';
  return `<th scope="col"${state}${alignClass(column)}><button type="button" class="sort-btn" data-sort-table="${esc(table)}" data-sort-key="${esc(column.key)}" data-sort-number="${column.isNumber ? '1' : ''}">${esc(column.label)}${arrow}</button></th>`;
}

/**
 * The table, sorted as the table state says.
 *
 * @param {string} table the table name (chunks, packages, inputs)
 * @param {string} caption the caption for screen readers
 * @param {Column[]} columns
 * @param {any[]} rows
 * @returns {string}
 */
export function sortTableHtml(table, caption, columns, rows) {
  const body = sortRows(rows, sortOf(table)).map((row) => `<tr>${columns.map((column) => `<td${alignClass(column)}>${column.cell(row)}</td>`).join('')}</tr>`);
  return `<div class="table-scroll" data-table="${esc(table)}"><table class="bundle-table">
    <caption class="visually-hidden">${esc(caption)}</caption>
    <thead><tr>${columns.map((column) => headHtml(table, column)).join('')}</tr></thead>
    <tbody>${body.join('')}</tbody></table></div>`;
}

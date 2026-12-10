// @ts-check
/*
 * The library dependency diagram (docs/MULTI-LIBRARY.md 7.1, 7.4): one box per library, a dashed
 * line with an open arrow from a library to each library it depends on (UML dependency, as in the
 * composition diagram). Columns by depth: a library with no documented dependency is in the right
 * column; a library that depends on it is left of it. Each box links to the home of its library.
 * Inline SVG in the shared diagram classes (css/dashboard/diagram.css), so it follows the theme.
 */
import { esc } from '../../core/dom.js';
import { otherLibraryHref } from '../../core/site-scope.js';
import { markersHtml, measureText, textListHtml } from '../../dashboard/diagram/svg-parts.js';
import { entriesText } from '../switcher/switcher-html.js';

const BOX = { height: 56, gapX: 96, gapY: 20, padX: 52, min: 180, max: 320 };

/**
 * The column of each library: 0 for a library with no dependency in the site, else one more than
 * its deepest dependency. A cycle stops at the libraries seen on the path.
 *
 * @param {SiteLibrary[]} libraries
 * @returns {Map<string, number>}
 */
export function depthOf(libraries) {
  const bySlug = new Map(libraries.map((library) => [library.slug, library]));
  const depths = new Map();
  const visit = (slug, path) => {
    if (depths.has(slug)) return depths.get(slug);
    const deps = (bySlug.get(slug).dependsOn || []).filter((dep) => bySlug.has(dep) && !path.includes(dep));
    const depth = deps.length ? 1 + Math.max(...deps.map((dep) => visit(dep, [...path, dep]))) : 0;
    depths.set(slug, depth);
    return depth;
  };
  libraries.forEach((library) => visit(library.slug, [library.slug]));
  return depths;
}

/** The boxes: x from the column (deepest on the left), y from the place in the column. */
function placeBoxes(libraries) {
  const depths = depthOf(libraries);
  const maxDepth = Math.max(0, ...depths.values());
  const width = Math.min(BOX.max, Math.max(BOX.min, ...libraries.map((library) => Math.max(measureText(library.title || library.name, true), measureText(`v${library.version} · ${entriesText(library)}`, false)) + BOX.padX)));
  const rows = new Map();
  return libraries.map((library) => {
    const column = maxDepth - depths.get(library.slug);
    const row = rows.get(column) || 0;
    rows.set(column, row + 1);
    return { library, x: 1 + column * (width + BOX.gapX), y: 1 + row * (BOX.height + BOX.gapY), width };
  });
}

function boxHtml(box) {
  const { library, x, y, width } = box;
  return `<a class="diagram-box" href="${otherLibraryHref(library.slug, '#/')}" aria-label="${esc(library.title || library.name)}">
    <rect x="${x + 0.5}" y="${y + 0.5}" width="${width - 1}" height="${BOX.height - 1}" rx="8"></rect>
    <text class="diagram-icon" x="${x + 12}" y="${y + 36}" aria-hidden="true">package_2</text>
    <text class="diagram-name" x="${x + 40}" y="${y + 24}">${esc(library.title || library.name)}</text>
    <text class="diagram-meta" x="${x + 40}" y="${y + 42}">v${esc(library.version)} · ${esc(entriesText(library))}</text></a>`;
}

/** A line from the right side of a library to the left side of a library it depends on. */
function lineHtml(from, to) {
  const startX = from.x + from.width;
  const startY = from.y + BOX.height / 2;
  const endX = to.x - 2;
  const endY = to.y + BOX.height / 2;
  const middle = (startX + endX) / 2;
  return `<path class="diagram-line is-depends" d="M${startX} ${startY} C${middle} ${startY} ${middle} ${endY} ${endX} ${endY}" marker-end="url(#lib-deps-arrow)"></path>`;
}

/**
 * The diagram, or a sentence when no library depends on another.
 *
 * @param {SiteLibrary[]} libraries
 * @returns {string} HTML.
 */
export function dependencyDiagramHtml(libraries) {
  const boxes = placeBoxes(libraries);
  const bySlug = new Map(boxes.map((box) => [box.library.slug, box]));
  const pairs = boxes.flatMap((box) => (box.library.dependsOn || []).filter((slug) => bySlug.has(slug)).map((slug) => [box, bySlug.get(slug)]));
  if (!pairs.length) return '<p class="diagram-empty">No library of this site depends on another one.</p>';
  const width = Math.max(...boxes.map((box) => box.x + box.width)) + 2;
  const height = Math.max(...boxes.map((box) => box.y + BOX.height)) + 2;
  const sentences = pairs.map(([from, to]) => `${from.library.title || from.library.name} depends on ${to.library.title || to.library.name}`);
  return `<div class="diagram-frame"><div class="diagram-scroll"><svg class="diagram-svg lib-deps" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Library dependencies">
    ${markersHtml('lib-deps')}${pairs.map(([from, to]) => lineHtml(from, to)).join('')}${boxes.map(boxHtml).join('')}</svg></div></div>${textListHtml(sentences)}`;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInventoryIndex } from '../inventory/inventory-index.js';
import { heritageGraph, hasHeritage } from './heritage-graph.js';
import { BOX, boxWidth, fitText, layoutHeritage } from './heritage-layout.js';
import { busesAbove, gapFor, LANES, linkPath } from './heritage-links.js';
import { fittingCount, limitRows, ROW_LIMIT, settleLevels } from './layered-rows.js';

const entity = (id, extra = {}) => ({ id, name: id.split(':')[1], kind: id.split(':')[0], isPublic: true, path: 'a.ts', line: 1, ...extra });
const edge = (from, to, type) => ({ from, to, type });
const SUBCLASSES = Array.from({ length: 9 }, (_, position) => `component:sub${position}`);

/** paged extends data, data extends DataSource (a package class); paged also implements size. */
const INVENTORY = {
  schemaVersion: '0.4.0', name: 'lib', version: '1', kindGroups: [],
  stats: { byKind: {}, totals: {}, edgesByType: {}, packages: {}, unreferenced: [] },
  entities: [entity('class:paged'), entity('class:data'), entity('interface:size'), entity('directive:base'), entity('class:leaf'), ...SUBCLASSES.map((id) => entity(id))],
  externals: [{ id: 'external:@angular/cdk/collections#DataSource', name: 'DataSource', package: '@angular/cdk/collections' }],
  edges: [
    edge('class:paged', 'class:data', 'extends'),
    edge('class:data', 'external:@angular/cdk/collections#DataSource', 'extends'),
    edge('class:paged', 'interface:size', 'implements'),
    edge('class:leaf', 'class:paged', 'extends'),
    ...SUBCLASSES.map((id) => edge(id, 'directive:base', 'extends')),
  ],
};
const INDEX = buildInventoryIndex(INVENTORY);
const levelOf = (graph, id) => graph.nodes.find((node) => node.id === id).level;

test('the graph walks the whole chain up and the subclasses down', () => {
  const graph = heritageGraph(INDEX, 'class:paged');
  assert.deepEqual(graph.nodes.map((node) => node.id), ['class:paged', 'class:data', 'interface:size', 'external:@angular/cdk/collections#DataSource', 'class:leaf']);
  assert.equal(levelOf(graph, 'class:data'), -1);
  assert.equal(levelOf(graph, 'external:@angular/cdk/collections#DataSource'), -2);
  assert.equal(levelOf(graph, 'class:leaf'), 1);
  assert.deepEqual(graph.links.map((link) => link.type), ['extends', 'implements', 'extends', 'extends']);
  assert.equal(hasHeritage(heritageGraph(INDEX, 'service:none')), false);
});

test('settleLevels moves a parent above all of its children (a diamond)', () => {
  const levels = new Map([['root', 0], ['a', -1], ['top', -1]]);
  settleLevels(levels, [{ from: 'root', to: 'a' }, { from: 'root', to: 'top' }, { from: 'a', to: 'top' }], 'root');
  assert.equal(levels.get('top'), -2);
  const cycle = new Map([['x', 0], ['y', -1]]);
  settleLevels(cycle, [{ from: 'x', to: 'y' }, { from: 'y', to: 'x' }], 'x');
  assert.ok(Number.isFinite(cycle.get('y')));
});

test('a wide row shows ROW_LIMIT boxes and "+N more" until it is open', () => {
  const graph = heritageGraph(INDEX, 'directive:base');
  const cut = limitRows(graph, new Set(), 'directive:base');
  const more = cut.nodes.find((node) => node.role === 'more');
  assert.equal(cut.nodes.filter((node) => node.role === 'child').length, ROW_LIMIT);
  assert.equal(more.moreCount, SUBCLASSES.length - ROW_LIMIT);
  assert.equal(limitRows(graph, new Set([`more:${more.level}`]), 'directive:base').nodes.length, SUBCLASSES.length + 1);
});

test('box widths stay between the limits and long names are cut', () => {
  assert.equal(boxWidth({ name: 'A', meta: 'B' }), BOX.minWidth);
  assert.equal(boxWidth({ name: 'X'.repeat(200), meta: '' }), BOX.maxWidth);
  const fitted = fitText({ name: 'VeryLongName'.repeat(10), meta: 'Class' });
  assert.ok(fitted.name.endsWith('…'));
  assert.ok(fitted.name.length * BOX.name <= BOX.maxWidth - BOX.inner);
});

test('the layout is deterministic, rows are centred and boxes do not overlap', () => {
  const graph = limitRows(heritageGraph(INDEX, 'directive:base'), new Set(), 'directive:base');
  const first = layoutHeritage(graph);
  assert.deepEqual(layoutHeritage(graph), first);
  const root = first.boxes.find((box) => box.id === 'directive:base');
  assert.ok(Math.abs(root.x + root.width / 2 - first.width / 2) <= 1);
  const row = first.boxes.filter((box) => box.y === first.boxes[1].y).sort((one, two) => one.x - two.x);
  row.slice(1).forEach((box, position) => assert.ok(box.x >= row[position].x + row[position].width + BOX.gapX - 1));
  assert.equal(first.paths.length, ROW_LIMIT);
});

test('a line goes up from the child, across on its bus, up to the parent', () => {
  assert.equal(linkPath({ x: 40, y: 200 }, 172, { x: 250, y: 56 }), 'M40 200 V172 H250 V56');
  assert.equal(linkPath({ x: 40, y: 200 }, 172, { x: 40, y: 56 }), 'M40 200 V56');
});

test('each parent and kind of link has its own bus, at its own height', () => {
  const links = [{ from: 'a', to: 'p', type: 'implements' }, { from: 'a', to: 'q', type: 'implements' }, { from: 'b', to: 'p', type: 'extends' }];
  assert.deepEqual(busesAbove(new Set(['a', 'b']), links), ['p|extends', 'p|implements', 'q|implements']);
  assert.equal(gapFor(1), LANES.minGap);
  assert.ok(gapFor(6) > LANES.minGap);
  const graph = heritageGraph(INDEX, 'class:paged');
  const layout = layoutHeritage(graph);
  const busY = (path) => Number(path.path.split(' V')[1]?.split(' ')[0]);
  const fromPaged = layout.paths.filter((path) => path.from === 'class:paged');
  assert.notEqual(busY(fromPaged[0]), busY(fromPaged[1]));
  const ends = fromPaged.map((path) => path.path.split(' ').slice(-2).join(' '));
  assert.equal(new Set(ends).size, ends.length);
});

test('a row keeps only the boxes that fit in the width', () => {
  const row = SUBCLASSES.map((id) => ({ id, node: null, level: 1, role: 'child' }));
  assert.equal(fittingCount(row, { width: 600, gap: 20, widthOf: () => 200 }), 2);
  assert.equal(fittingCount(row, { width: 100, gap: 20, widthOf: () => 200 }), 1);
  assert.equal(fittingCount(row, undefined), ROW_LIMIT);
  const cut = limitRows(heritageGraph(INDEX, 'directive:base'), new Set(), 'directive:base', { width: 600, gap: 20, widthOf: () => 200 });
  assert.equal(cut.nodes.filter((node) => node.role === 'child').length, 2);
});

test('a diagram wider than its card starts each row at the left edge', () => {
  const graph = heritageGraph(INDEX, 'directive:base');
  const wide = layoutHeritage(graph, undefined, 200);
  assert.ok(wide.boxes.every((box) => box.x >= BOX.pad));
  const rowStarts = new Set(wide.boxes.map((box) => box.y)).size;
  assert.equal(wide.boxes.filter((box) => box.x === BOX.pad).length, rowStarts);
});


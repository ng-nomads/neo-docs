/*
 * The analysis (analyze.json, schema 1) from an esbuild metafile and the build output folder.
 * Same input, same bytes: no time stamps, every list sorted. Sizes are bytes.
 *   chunks    each script and stylesheet on disk: initial or lazy, routes, raw/gzip/brotli
 *             (measured), and its packages and files (shares of the raw size, metafile/chunk-parts.cjs)
 *   packages  each package over all chunks; gzip and brotli are estimates (the chunk's compressed
 *             size in proportion to the raw share)
 *   inputs    the 20 biggest source files over all chunks
 *   totals    initial, lazy and all files
 * The budgets are added by the caller (budgets/budget-check.cjs).
 */
const fs = require('fs');
const path = require('path');
const { initialOutputs, chunkName } = require('../metafile/chunk-graph.cjs');
const { routesOfInputs } = require('../metafile/route-names.cjs');
const { chunkParts, byRawThenName } = require('../metafile/chunk-parts.cjs');
const { sizesOf, addSizes } = require('../sizes/file-sizes.cjs');
const { safePath } = require('../metafile/input-owner.cjs');

const TOP_INPUTS = 20;
const typeOf = (file) => (file.endsWith('.css') ? 'style' : 'script');
const isAsset = (key) => /\.(m?js|css)$/.test(key);

/** The routes of each chunk: its own (entry file), else the routes of the lazy chunks that import it. */
function chunkRoutes(metafile, keys, initial, routeOfInput) {
  const routes = new Map(keys.map((key) => [key, new Set()]));
  keys.filter((key) => !initial.has(key) && metafile.outputs[key].entryPoint && routeOfInput.has(metafile.outputs[key].entryPoint)).forEach((key) => {
    const route = routeOfInput.get(metafile.outputs[key].entryPoint);
    const queue = [key];
    for (const seen = new Set(); queue.length;) {
      const next = queue.shift();
      if (seen.has(next) || initial.has(next) || !routes.has(next)) continue;
      seen.add(next);
      routes.get(next).add(route);
      (metafile.outputs[next].imports || []).filter((item) => item.kind === 'import-statement').forEach((item) => queue.push(item.path));
    }
  });
  return routes;
}

/** Packages over all chunks, with estimated compressed shares. */
function packageTotals(chunks, total) {
  const packages = new Map();
  chunks.forEach((chunk) => chunk.packages.forEach((part) => {
    if (!packages.has(part.name)) packages.set(part.name, { name: part.name, kind: part.kind, raw: 0, gzip: 0, brotli: 0, chunks: [] });
    const owner = packages.get(part.name);
    const ratio = chunk.raw ? part.raw / chunk.raw : 0;
    owner.raw += part.raw;
    owner.gzip += chunk.gzip * ratio;
    owner.brotli += chunk.brotli * ratio;
    owner.chunks.push(chunk.file);
  }));
  return [...packages.values()].map((item) => ({
    ...item, gzip: Math.round(item.gzip), brotli: Math.round(item.brotli), percent: total ? Math.round((item.raw / total) * 1000) / 10 : 0,
  })).sort(byRawThenName);
}

/** The biggest source files over all chunks. */
function topInputs(chunks) {
  const inputs = new Map();
  chunks.forEach((chunk) => chunk.packages.forEach((part) => part.files.forEach((file) => {
    const key = `${part.name}\n${file.path}`;
    if (!inputs.has(key)) inputs.set(key, { path: file.path, package: part.name, kind: part.kind, raw: 0, chunks: [] });
    inputs.get(key).raw += file.raw;
    inputs.get(key).chunks.push(chunk.file);
  })));
  return [...inputs.values()].sort(byRawThenName).slice(0, TOP_INPUTS);
}

/**
 * @param {{ metafile: any, outputFolder: string, root: string, about: Record<string, any> }} input
 *   about: project, configuration, angular, builder
 * @returns {Record<string, any>} the analysis without budgets, and `facts` for the budget check
 */
function buildReport({ metafile, outputFolder, root, about }) {
  const html = fs.readFileSync(path.join(outputFolder, 'index.html'), 'utf8');
  const keys = Object.keys(metafile.outputs).filter((key) => isAsset(key) && fs.existsSync(path.join(outputFolder, key))).sort();
  const initial = initialOutputs(metafile, html);
  const readSource = (input) => { const file = path.resolve(root, input); return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null; };
  const routes = chunkRoutes(metafile, keys, initial, routesOfInputs(metafile, readSource));
  const chunks = keys.map((key) => {
    const output = metafile.outputs[key];
    const sizes = sizesOf(fs.readFileSync(path.join(outputFolder, key)));
    const parts = chunkParts(output, sizes.raw, root);
    return {
      file: key, name: chunkName(key, output), type: typeOf(key), isInitial: initial.has(key), routes: [...routes.get(key)].sort(),
      entry: output.entryPoint ? safePath(output.entryPoint, root) : null, ...sizes, metafileBytes: parts.metafileBytes, packages: parts.packages,
    };
  }).sort((a, b) => Number(b.isInitial) - Number(a.isInitial) || b.raw - a.raw || a.file.localeCompare(b.file));
  const totals = {
    initial: { files: chunks.filter((chunk) => chunk.isInitial).length, ...addSizes(chunks.filter((chunk) => chunk.isInitial)) },
    lazy: { files: chunks.filter((chunk) => !chunk.isInitial).length, ...addSizes(chunks.filter((chunk) => !chunk.isInitial)) },
    all: { files: chunks.length, ...addSizes(chunks) },
  };
  const componentStyles = Object.entries(metafile.outputs)
    .filter(([key, output]) => key.endsWith('.css') && !keys.includes(key) && Object.keys(output.inputs || {}).some((input) => input.startsWith('angular:styles/component')))
    .map(([key, output]) => ({ file: key, raw: output.bytes })).sort((a, b) => b.raw - a.raw || a.file.localeCompare(b.file));
  return {
    report: { schema: 1, ...about, totals, chunks, packages: packageTotals(chunks, totals.all.raw), inputs: topInputs(chunks) },
    facts: { files: chunks.map(({ file, name, type, isInitial, raw }) => ({ file, name, type, isInitial, raw })), componentStyles },
  };
}

module.exports = { buildReport };

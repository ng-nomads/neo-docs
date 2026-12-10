/*
 * The parts of one output file: per package (or your code, or angular (generated)) and per file.
 * esbuild counts `bytesInOutput` before the Angular optimizer runs, so their sum is not the size
 * of the file on disk. The parts are scaled to the real raw size: each file gets the share
 * bytesInOutput / sum of the chunk, in whole bytes (largest remainder), so the parts of a chunk add
 * up to its raw size exactly. They are shares of the raw size, not compressed sizes. A part with
 * 0 bytes is left out.
 */
const { ownerOf, GENERATED } = require('./input-owner.cjs');

/**
 * Whole numbers in proportion to the weights that add up to `total` (largest remainder).
 * @param {number[]} weights
 * @param {number} total
 * @returns {number[]}
 */
function shareOut(weights, total) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const exact = weights.map((weight) => (weight * total) / sum);
  const whole = exact.map(Math.floor);
  let rest = total - whole.reduce((a, b) => a + b, 0);
  exact.map((value, index) => ({ index, part: value - whole[index] }))
    .sort((a, b) => b.part - a.part || a.index - b.index)
    .forEach(({ index }) => { if (rest > 0) { whole[index] += 1; rest -= 1; } });
  return whole;
}

const byRawThenName = (a, b) => b.raw - a.raw || (a.name || a.path).localeCompare(b.name || b.path);

/**
 * @param {{ inputs: Record<string, { bytesInOutput: number }> }} output a metafile output
 * @param {number} raw the size of the file on disk
 * @param {string} root the workspace folder
 * @returns {{ metafileBytes: number, packages: { name: string, kind: string, raw: number, files: { path: string, raw: number }[] }[] }}
 */
function chunkParts(output, raw, root) {
  const entries = Object.entries(output.inputs || {}).map(([input, value]) => ({ owner: ownerOf(input, root), bytes: value.bytesInOutput || 0 }));
  const metafileBytes = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  if (!metafileBytes && raw) entries.push({ owner: { kind: 'generated', name: GENERATED, file: '(no source)' }, bytes: 1 });
  const shares = shareOut(entries.map((entry) => entry.bytes), raw);
  const packages = new Map();
  entries.forEach((entry, index) => {
    const { name, kind, file } = entry.owner;
    if (!packages.has(name)) packages.set(name, { name, kind, raw: 0, files: new Map() });
    const owner = packages.get(name);
    owner.raw += shares[index];
    owner.files.set(file, (owner.files.get(file) || 0) + shares[index]);
  });
  return {
    metafileBytes,
    packages: [...packages.values()].filter((owner) => owner.raw > 0).map((owner) => ({
      ...owner, files: [...owner.files].filter(([, size]) => size > 0).map(([path, size]) => ({ path, raw: size })).sort(byRawThenName),
    })).sort(byRawThenName),
  };
}

module.exports = { chunkParts, shareOut, byRawThenName };

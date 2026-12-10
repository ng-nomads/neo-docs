/*
 * The sizes of one output file: raw bytes, gzip (zlib level 9) and brotli (quality 11, the
 * highest). A host may compress with other settings, so the real transfer size can differ a little.
 */
const zlib = require('zlib');

/**
 * @param {Buffer} content
 * @returns {{ raw: number, gzip: number, brotli: number }}
 */
function sizesOf(content) {
  return {
    raw: content.length,
    gzip: zlib.gzipSync(content, { level: 9 }).length,
    brotli: zlib.brotliCompressSync(content, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: zlib.constants.BROTLI_MAX_QUALITY, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: content.length },
    }).length,
  };
}

/** The sum of a list of sizes. */
const addSizes = (list) => list.reduce((sum, item) => ({ raw: sum.raw + item.raw, gzip: sum.gzip + item.gzip, brotli: sum.brotli + item.brotli }), { raw: 0, gzip: 0, brotli: 0 });

module.exports = { sizesOf, addSizes };

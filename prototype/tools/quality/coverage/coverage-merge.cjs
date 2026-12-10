/**
 * Merges the coverage of one test run into the saved total.
 * The saved total holds counts per file (coverage-summary.cjs), by library-relative path.
 *
 * - A full run replaces the total.
 * - A delta run replaces only the files that ran: the files in the run's coverage that belong to
 *   the components whose specs ran (`ownFiles`). A shared file that a delta spec also loaded keeps
 *   its saved counts, because one spec alone shows less coverage than all specs together. A file
 *   that the total does not have yet is added.
 */

/**
 * @param saved { [file]: counts } the saved total
 * @param delta { [file]: counts } the counts of the run
 * @param options.isFull true for a full run
 * @param options.ownFiles Set of files of the components whose specs ran
 * @returns { [file]: counts } a new total, with sorted keys
 */
function mergeCoverage(saved, delta, { isFull, ownFiles = new Set() }) {
  const merged = isFull ? {} : { ...saved };
  Object.entries(delta).forEach(([file, counts]) => {
    if (isFull || ownFiles.has(file) || !(file in merged)) merged[file] = counts;
  });
  return sortKeys(merged);
}

/** The same object with its keys in order, so the saved file has the same bytes for the same counts. */
function sortKeys(object) {
  return Object.fromEntries(Object.keys(object).sort().map((key) => [key, object[key]]));
}

module.exports = { mergeCoverage, sortKeys };

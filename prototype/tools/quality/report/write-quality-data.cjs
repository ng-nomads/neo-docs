/**
 * Puts the quality results into the shell data, after each extraction and after each dev
 * quality run:
 * - library.json and library.js: `quality` (summary) on each entry that has results, and
 *   `library.quality = { source, version }`. version is a hash of all details: the shell adds it
 *   to the details URL, so a browser never shows old details;
 * - data/quality/<entry id>.json: the details of one entry (the shell loads it on demand).
 * Quality off: no quality field and no details folder, so the page shows nothing.
 * library.json and library.js are written in the same form as extract/write-library.cjs.
 */
const fs = require('fs');
const path = require('path');
const { writeFolder } = require('../../../../preview/tools/generate/write-if-changed.cjs');
const { hashText } = require('../run/library-paths.cjs');
const { mapComponents } = require('./component-map.cjs');
const { summarizeEntry } = require('./quality-summary.cjs');
const { readQualityResults } = require('./read-ci-reports.cjs');

const DETAILS_FOLDER = 'quality';

function writeLibraryFiles(dataFile, library) {
  const json = JSON.stringify(library, null, 1);
  if (fs.readFileSync(dataFile, 'utf8') === json) return false;
  fs.writeFileSync(dataFile, json);
  fs.writeFileSync(path.join(path.dirname(dataFile), 'library.js'), `window.NEO_LIBRARY = ${JSON.stringify(library)};\n`);
  return true;
}

/** Removes the quality fields of an earlier run. */
function removeQuality(library) {
  delete library.quality;
  library.entries.forEach((entry) => delete entry.quality);
}

/**
 * @param config the read config (with `data` = the library.json to change)
 * @param options.isBuild reports first (read-ci-reports.cjs)
 * @returns {{ isChanged: boolean, entries: number, version: string | null }} entries = entries with a summary
 */
function writeQualityData(config, { isBuild = false } = {}) {
  const library = JSON.parse(fs.readFileSync(config.data, 'utf8'));
  const detailsFolder = path.join(path.dirname(config.data), DETAILS_FOLDER);
  removeQuality(library);
  if (!config.quality.isOn) {
    fs.rmSync(detailsFolder, { recursive: true, force: true });
    return { isChanged: writeLibraryFiles(config.data, library), entries: 0, version: null };
  }
  const results = readQualityResults(config, { isBuild });
  const componentMap = mapComponents(library.entries, { libraryRoot: config.libraryRoot, sourceDir: config.sourceDir });
  const detailFiles = {};
  library.entries.forEach((entry) => {
    const quality = componentMap.has(entry.id) ? summarizeEntry(componentMap.get(entry.id), results) : null;
    if (!quality) return;
    entry.quality = quality.summary;
    detailFiles[`${entry.id}.json`] = `${JSON.stringify({ id: entry.id, ...quality.details })}\n`;
  });
  const version = hashText(Object.keys(detailFiles).sort().map((name) => name + detailFiles[name]).join('\n'));
  library.quality = { source: results.source, version };
  writeFolder(detailsFolder, detailFiles);
  return { isChanged: writeLibraryFiles(config.data, library), entries: Object.keys(detailFiles).length, version };
}

module.exports = { writeQualityData, DETAILS_FOLDER };

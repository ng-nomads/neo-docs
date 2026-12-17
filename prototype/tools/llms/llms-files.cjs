/**
 * The files for AI tools, made from the extracted data (the TypeScript AST, extract/):
 *   llms.txt                     the index: a link per component (https://llmstxt.org)
 *   llms-full.txt                every public component of the site in one file
 *   llms/<component>.llms.txt    one component
 *   llms/<component>.example.ts  a standalone component that uses it
 * More than one library: the component files are in llms/<library slug>/.
 * `neo-docs build` writes them; `neo-docs dev` makes them for each request, so they are never old.
 */
const fs = require('fs');
const path = require('path');
const { componentText, oneLine } = require('./component-text.cjs');
const { indexText, fullText } = require('./index-text.cjs');
const { indexTypes } = require('./type-text.cjs');
const { loadGenerator } = require('./load-generator.cjs');

const INDEX_FILE = 'llms.txt';
const FULL_FILE = 'llms-full.txt';
const FOLDER = 'llms';

const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const readJson = (file, missing) => JSON.parse(readText(file) || missing);

/** The data folders of the site: one, or one per library of site.json. */
function libraryFolders(dataDir, site) {
  if (!site) return [{ slug: '', folder: dataDir }];
  return site.libraries.map((library) => ({ slug: library.slug, folder: path.join(dataDir, path.dirname(library.files.library)) }));
}

/** The written examples of an entry, in the order of its page. */
function writtenExamples(library, entry) {
  const byId = new Map((library.examples || []).map((example) => [example.id, example]));
  return (entry.examples || []).map((id) => byId.get(id)).filter((example) => example && example.code);
}

/** The text parts of one public entry. The first written example is the example file, else a generated one. */
function describeEntry(entry, { library, typeIndex, generator }) {
  const [first, ...otherExamples] = writtenExamples(library, entry);
  const example = first ? { code: first.code, isWritten: true } : { code: generator.typescriptFor(entry), isWritten: false };
  const textAt = (level) => componentText(entry, { typeIndex, example, otherExamples, level });
  return { id: entry.id, name: entry.exportName, kind: entry.kind, summary: oneLine(entry.doc || '').split(/(?<=\.)\s/)[0], code: example.code, textAt };
}

function describeLibrary(folder, { sidecarScript, projectRoot }) {
  const library = readJson(path.join(folder, 'library.json'), '{"entries":[]}');
  const typeIndex = indexTypes(readJson(path.join(folder, 'inventory.json'), '{}'));
  const generator = loadGenerator(library, { sidecarScript, projectRoot });
  const entries = library.entries.filter((entry) => entry.isPublic);
  return { name: library.name, version: library.version, components: entries.map((entry) => describeEntry(entry, { library, typeIndex, generator })) };
}

/**
 * @param dataDir  the data folder of the site (library.json, or site.json and libraries/)
 * @param options  { projectRoot }: a folder with esbuild, when neo-docs has no copy
 * @returns {Map<string, string>} the file path in the site -> its text
 */
function llmsFiles(dataDir, { projectRoot = null } = {}) {
  const sidecarScript = readText(path.join(dataDir, 'sidecars.js'));
  const site = readJson(path.join(dataDir, 'site.json'), 'null');
  const folders = libraryFolders(dataDir, site).filter(({ folder }) => fs.existsSync(path.join(folder, 'library.json')));
  const libraries = folders.map(({ slug, folder }) => ({
    ...describeLibrary(folder, { sidecarScript, projectRoot }),
    folder: folders.length > 1 ? `${FOLDER}/${slug}` : FOLDER,
  }));
  const files = new Map([[INDEX_FILE, indexText(libraries, site && site.workspace.name)], [FULL_FILE, fullText(libraries)]]);
  libraries.forEach(({ folder, components }) => components.forEach(({ id, code, textAt }) => {
    files.set(`${folder}/${id}.llms.txt`, textAt(1));
    files.set(`${folder}/${id}.example.ts`, code);
  }));
  return files;
}

/** Writes the files into the site folder. Returns their number. */
function writeLlmsFiles(dataDir, outDir, options) {
  const files = llmsFiles(dataDir, options);
  files.forEach((text, file) => {
    const target = path.join(outDir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  });
  return files.size;
}

/** True for a URL path that the dev server answers with llmsFiles(). */
const isLlmsPath = (urlPath) => urlPath === `/${INDEX_FILE}` || urlPath === `/${FULL_FILE}` || urlPath.startsWith(`/${FOLDER}/`);

module.exports = { llmsFiles, writeLlmsFiles, isLlmsPath };

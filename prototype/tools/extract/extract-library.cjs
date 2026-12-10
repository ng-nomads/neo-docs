/* Reads one Angular library (read-only) and returns the docs entries. Used by main.cjs and by the tests. */
const path = require('path');
const { loadProgram, libraryView, legacyLayout, readExternalModules } = require('./program/load-program.cjs');
const { readPublicApi, listExports } = require('./program/read-public-api.cjs');
const { createTypeDescriber } = require('./types/describe-type.cjs');
const { createTypeSampler } = require('./types/type-sample.cjs');
const { createSyntaxReader } = require('./classes/read-syntax.cjs');
const { readMetadata } = require('./classes/read-metadata.cjs');
const { createMemberReader } = require('./classes/read-members.cjs');
const { createMemberResolver } = require('./classes/resolve-members.cjs');
const { createMarkdownRenderer } = require('./markdown/render-markdown.cjs');
const { createEntryBuilder } = require('./build-entry.cjs');
const { readComponentRules, filterComponents } = require('./select/component-filter.cjs');
const { finishEntries } = require('./finish-entries.cjs');
const { attachDocFiles } = require('./examples/assemble/attach-doc-files.cjs');
const { extractTimer: timer } = require('../profile/phase-timer.cjs');

/** `@Pipe({ name })` of a class, or null. */
function readPipe(context, publicApi, syntax, node) {
  const call = syntax.findDecoratorCall(node, 'Pipe');
  const pipeName = call && syntax.readString(syntax.readProperty(call.arguments[0], 'name'));
  if (!pipeName) return null;
  const exportName = publicApi.exportNameOf(context.checker.getSymbolAtLocation(node.name));
  return { className: node.name.text, exportName, isPublic: !!exportName, pipeName, path: path.relative(context.libraryDir, node.getSourceFile().fileName) };
}

/**
 * @param options.repoRoot     the library repo (its TypeScript and node_modules are used)
 * @param options.library      the library layout (config/library-plan.cjs); none: one from libraryDir and entryFile
 * @param options.libraryDir   old form: the folder with the source files to read
 * @param options.packageJson  `{ name, version }` of the library
 * @param options.entryFile    old form: the public API file (may be missing for a fixture)
 * @param options.shared       { context, publicApi } of a program over many libraries (extract/site/); none: a new program
 * @param options.sidecars     Map of class name -> docs file (see anatomy/read-sidecars.cjs)
 * @param options.docsConfig   the neo-docs config (`samples` defaults)
 * @param options.docFiles     examples files (examples/markdown/read-example-file.cjs); their owner is set here
 * @param options.programLoader keeps the program between runs (session/program-loader.cjs); none: a new program
 * Returns { entries, pipes, gaps, context, publicApi, exports }.
 */
/** The classes the config `components` rules keep (select/component-filter.cjs). */
function selectComponents(found, { context, publicApi, libraryDir, docsConfig, gaps }) {
  const { checker } = context;
  const isExported = (className) => {
    const entry = found.find((item) => item.className === className);
    return !!publicApi.exportNameOf(checker.getSymbolAtLocation(entry.node.name));
  };
  const result = filterComponents(found, { rules: readComponentRules(docsConfig), libraryDir, isExported });
  gaps.push(...result.problems);
  return result.kept;
}

/** The program context and public API: shared by many libraries, else a new program for this one. */
function openLibrary({ repoRoot, library, shared, programLoader, gaps }) {
  if (shared) return { context: libraryView(shared.context, library), publicApi: shared.publicApi };
  const whole = timer.measure('program load', () => loadProgram(repoRoot, [library], programLoader));
  const publicApi = timer.measure('public API', () => readPublicApi(whole, gaps));
  return { context: libraryView(whole, library), publicApi };
}

function extractLibrary({ repoRoot, library = null, libraryDir, packageJson, entryFile, shared = null, sidecars = new Map(), docsConfig = {}, docFiles = [], programLoader = null }) {
  const gaps = [];
  const layout = library || legacyLayout(libraryDir, packageJson.name, entryFile || path.join(libraryDir, 'public-api.ts'));
  const { context, publicApi } = openLibrary({ repoRoot, library: layout, shared, programLoader, gaps });
  const describer = createTypeDescriber(context, publicApi, readExternalModules(context), packageJson.name);
  const syntax = createSyntaxReader(context.typescript);
  const sampler = createTypeSampler(context, docsConfig.samples);
  const builder = createEntryBuilder(context, {
    syntax,
    memberReader: createMemberReader(context, syntax),
    resolver: createMemberResolver(context, describer, sampler),
    sampler,
    publicApi,
    packageName: packageJson.name,
    renderMarkdown: createMarkdownRenderer(repoRoot).renderMarkdown,
    sidecars,
    docsConfig,
    gaps,
  });
  const found = [];
  const pipes = [];
  timer.measure('class scan', () => context.sourceFiles.forEach((sourceFile) => {
    sourceFile.forEachChild((node) => {
      if (!context.typescript.isClassDeclaration(node) || !node.name) return;
      const metadata = readMetadata(syntax, context.typescript, node, gaps);
      if (metadata && metadata.selector) found.push({ node, metadata, className: node.name.text, kind: metadata.kind, file: sourceFile.fileName });
      const pipe = !metadata && readPipe(context, publicApi, syntax, node);
      if (pipe) pipes.push(pipe);
    });
  }));
  const classes = selectComponents(found, { context, publicApi, libraryDir: layout.sourceDir, docsConfig, gaps });
  attachDocFiles(docFiles, classes, sidecars);
  const entries = timer.measure('entries', () => classes.map(({ node, metadata }) => builder.buildEntry(node, metadata)));
  const unused = [...sidecars.keys()].filter((name) => !entries.some((entry) => entry.className === name));
  unused.forEach((name) => gaps.push(`docs file for ${name}: no component with this class name`));
  return { entries: timer.measure('finish entries (parents)', () => finishEntries(entries)), pipes, gaps, context, publicApi, exports: listExports(context, publicApi, layout) };
}

module.exports = { extractLibrary };

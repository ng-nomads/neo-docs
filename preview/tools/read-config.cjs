/**
 * Reads the neo-docs config (JSON form of PLAN.md section 4) and resolves its paths.
 * Which config: --config <file>, else NEO_DOCS_CONFIG, else (checkout) ../trial/neo-docs.config.json,
 * (installed) neo-docs.config.json in the working folder or a default config (install/work-folders.cjs).
 * Placeholders: {library} = library.root, {generated} = the generated folder of the preview. Other
 * paths are relative to the config file. The write folders come from install/work-folders.cjs.
 */
const fs = require('fs');
const path = require('path');
const { readQualityConfig } = require('./read-quality-config.cjs');
const { readGroupsConfig } = require('./read-groups-config.cjs');
const { readThemeConfig } = require('../../prototype/tools/theme/read-theme-config.cjs');
const { readDashboardOption } = require('../../prototype/tools/site-options/dashboard-option.cjs');
const { readLlmsOption } = require('../../prototype/tools/site-options/llms-option.cjs');
const { readGuidesConfig } = require('../../prototype/tools/extract/guides/guides-config.cjs');
const { readRelationsConfig } = require('../../prototype/tools/config/relations-config.cjs');
const { readAnalyzeConfig } = require('../../prototype/tools/analyze/config/analyze-config.cjs');
const { hasProjectPackage } = require('../../prototype/tools/install/load-module.cjs');
const { workFolders, defaultConfigFile, isInstalled, ensureWorkFolder } = require('../../prototype/tools/install/work-folders.cjs');
const { readCanvas } = require('./config/read-canvas.cjs');
const { libraryFields, previewPaths } = require('./config/library-fields.cjs');

/** The preview app of the package: src/, angular.json, tsconfig.json. Only read when installed. */
const PREVIEW = path.join(__dirname, '..');


function configFile() {
  const flag = process.argv.indexOf('--config');
  if (flag > 0 && process.argv[flag + 1]) return path.resolve(process.argv[flag + 1]);
  if (process.env.NEO_DOCS_CONFIG) return path.resolve(process.env.NEO_DOCS_CONFIG);
  return isInstalled() ? defaultConfigFile() : path.join(PREVIEW, '../trial/neo-docs.config.json');
}

const FOLDERS = workFolders(configFile());
if (FOLDERS.work) ensureWorkFolder(FOLDERS.work);
/** Messages and extract paths are relative to it: the neo-docs folder (checkout) or the project (installed). */
const ROOT = FOLDERS.base;
/** Output of the checks and caches (compile projects, quality results). Git-ignored. */
const CACHE = FOLDERS.cache;
/** The Angular workspace of a one-library config: preview/ (checkout), `.neo-docs/preview/` (installed). */
const HOME = FOLDERS.home;
const GENERATED = path.join(HOME, 'generated');
/** Downloaded font stylesheets and font files. Kept between builds, so a build after the first is offline. */
const FONT_CACHE = FOLDERS.fontCache;
/** Installed: the dev site folder (data/, preview/); the checkout keeps them in prototype/. */
const SITE_DATA = FOLDERS.site;


function readConfig() {
  const file = configFile();
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const base = path.dirname(file);
  const library = libraryFields(raw, file);
  const { libraryRoot } = library;
  /** A config path as an absolute path. */
  const resolve = (value) => {
    if (!value) return value;
    if (value.startsWith('{library}')) return path.join(libraryRoot, value.slice('{library}'.length));
    if (value.startsWith('{generated}')) return path.join(GENERATED, value.slice('{generated}'.length));
    return path.resolve(base, value);
  };
  const preview = raw.preview || {};
  const dataFile = raw.data ? resolve(raw.data) : path.join(SITE_DATA || path.join(PREVIEW, '../prototype'), 'data/library.json');
  return {
    file,
    raw,
    resolve,
    libraryRoot,
    importName: library.importName,
    sourceDir: library.sourceDir,
    /** The public API file of the library (library.entry). */
    entryFile: library.entryFile,
    /** The libraries of the config, read once when asked (prototype/tools/config/library-plan.cjs), with the `--library` filter. */
    libraryPlan: library.planOf,
    /** Forms B and C (no `library` key): the preview has one profile per library (tools/profiles/, tools/workspace/). */
    isMultiLibrary: !raw.library,
    /** The `--library` values of the command line (slugs or package names); empty: every library. */
    libraryFilter: library.only,
    /** The preview paths: every entry point to its source, with the config override first. */
    get tsconfigPaths() { return previewPaths(raw, libraryRoot, library.planOf()); },
    /** The data file of the shell. Default: prototype/data/library.json. */
    data: dataFile,
    sidecars: raw.sidecars ? resolve(raw.sidecars) : null,
    /** The shell file of the sidecars and the canvas (data/sidecars.js). Installed: always, next to the data. */
    sidecarData: raw.site && raw.site.sidecarData ? resolve(raw.site.sidecarData) : (SITE_DATA && path.join(path.dirname(dataFile), 'sidecars.js')),
    /** The layout file (saved note offsets) and its shell data file (data/layout.js, next to the library data). */
    layout: resolve((raw.site && raw.site.layout) || 'neo-docs.layout.json'),
    layoutData: path.join(path.dirname(dataFile), 'layout.js'),
    /** Zone change detection: preview.zone, else on when the project has zone.js (zoneless Angular apps have none). */
    zone: typeof preview.zone === 'boolean' ? preview.zone : hasProjectPackage('zone.js', libraryRoot),
    network: preview.network === true,
    generate: preview.generate || [],
    styles: (preview.styles || []).map(resolve),
    assets: preview.assets ? resolve(preview.assets) : null,
    head: preview.head || [],
    /** The canvas behind the component: colour and opacity 0..1 (boot/canvas.ts in the preview). */
    canvas: readCanvas(preview.canvas),
    /** Font stylesheets (URL or local CSS file). The build self-hosts them (tools/fonts/). */
    fonts: (preview.fonts || []).map((source) => (/^https?:\/\//.test(source) ? source : resolve(source))),
    providers: preview.providers ? resolve(preview.providers) : null,
    stubs: preview.stubs ? resolve(preview.stubs) : null,
    outputPath: preview.outputPath || !SITE_DATA ? resolve(preview.outputPath || '../prototype/preview') : path.join(SITE_DATA, 'preview'),
    /** Lint, tests, coverage and format on save (read-quality-config.cjs). All off by default. */
    quality: readQualityConfig(raw.quality, resolve),
    /** How the tree is grouped: the tag, stories on or off, the order of the top groups (read-groups-config.cjs). */
    groups: readGroupsConfig(raw.groups),
    /** The colours of the site: mode, accent preset or seed, tokens, extra CSS (theme/read-theme-config.cjs). */
    theme: readThemeConfig(raw.site && raw.site.theme, resolve),
    /** The library-team dashboard and the inventory it needs (site-options/dashboard-option.cjs). Default true. */
    dashboard: readDashboardOption(raw.site && raw.site.dashboard),
    llms: readLlmsOption(raw.site && raw.site.llms),
    /** The library guides: include, exclude, order, enabled (extract/guides/guides-config.cjs). */
    guides: readGuidesConfig(raw.guides),
    /** The relation views: `exclude` hides package items (config/relations-config.cjs). Default: nothing hidden. */
    relations: readRelationsConfig(raw.relations),
    /** The bundle analyzer: off unless `analyze.enabled` is true (analyze/config/analyze-config.cjs). */
    analyze: readAnalyzeConfig(raw, file),
  };
}

module.exports = { readConfig, configFile, readCanvas, ROOT, CACHE, PREVIEW, HOME, GENERATED, FONT_CACHE, SITE_DATA, FOLDERS };

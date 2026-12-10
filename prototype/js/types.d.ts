/*
 * Types for the editor and for `tsc -p prototype/jsconfig.json` only. No build step reads this
 * file and the browser never loads it. The shell modules use these names in JSDoc, for example
 * `@param {Entry} entry`.
 *
 * The shapes are the library data that tools/extract writes (data/library.json and the lazy
 * data/inventory.js, schemaVersion 0.4.0). Only the fields the shell reads are listed; extra fields
 * are allowed.
 */

/** One @Input, input() or model() of a component (library.json `entries[].inputs[]`). */
interface Input {
  name: string;
  kind: 'input' | 'model' | string;
  type: string;
  /** The control the page shows: boolean, number, text, options, json or none. */
  control?: 'boolean' | 'number' | 'text' | 'options' | 'json' | 'none';
  options?: unknown[];
  required?: boolean;
  default?: string;
  defaultValue?: unknown;
  sample?: unknown;
  doc?: string;
  [field: string]: any;
}

/** One @Output or output() of a component. */
interface Output {
  name: string;
  type: string;
  doc?: string;
  [field: string]: any;
}

/** A group of input notes around the stage: its title, its inputs and the part it points at. */
interface AnatomySection {
  title: string;
  inputs: string[];
  part: string;
  side?: 'left' | 'right' | 'top' | string;
}

/** One component or directive of the library (library.json `entries[]`). */
interface Entry {
  id: string;
  name: string;
  className: string;
  kind: 'component' | 'directive' | string;
  isPublic: boolean;
  selector: string;
  category: string;
  /** Where the group path comes from (tag, story, folder) and the path itself (null for the folder). */
  groupSource?: 'tag' | 'story' | 'folder' | 'folder-map';
  groupPath?: string[] | null;
  /** The display name from the story title. */
  title?: string;
  inputs: Input[];
  outputs: Output[];
  slots: { select: string; name: string }[];
  anatomy?: { sections?: AnatomySection[]; source?: 'tags' | 'examples' | 'sidecar' | 'auto'; samples?: Record<string, Record<string, unknown>>; [field: string]: any };
  examples?: string[];
  usedInExamples?: string[];
  [field: string]: any;
}

/** One example from an `*.examples.md` file (library.json `examples[]`). */
interface Example {
  id: string;
  title: string;
  owner: { kind: 'component' | 'pattern'; entryId?: string; patternId?: string };
  code: string;
  mocks?: { method: string; url: string; status?: number; delay?: number; file?: string; body?: unknown }[];
  [field: string]: any;
}

/** A pattern page: examples that use several components together. */
interface Pattern {
  id: string;
  title: string;
  examples: string[];
  [field: string]: any;
}

/** The whole library data (window.NEO_LIBRARY). */
interface Library {
  name: string;
  version: string;
  entries: Entry[];
  examples?: Example[];
  patterns?: Pattern[];
  [field: string]: any;
}

/** The quality summary of an entry (library.json `entries[].quality`). A part is missing when it has no results. */
interface QualitySummary {
  lint?: { errors: number; warnings: number };
  tests?: { passed: number; failed: number; skipped: number };
  coverage?: { lines: number | null; branches: number | null; functions: number | null };
}

/** The details of one entry (data/quality/<id>.json). */
interface QualityDetails {
  id: string;
  lint?: { file: string; line: number; column: number; rule: string; severity: 'error' | 'warning'; message: string }[];
  tests?: { spec: string; name: string; status: 'passed' | 'failed' | 'skipped'; durationMs: number; failure?: { message: string; file: string | null; line: number | null } }[];
  coverage?: { file: string; lines: number | null; branches: number | null; functions: number | null }[];
}

/** The kind of a library declaration (inventory `entities[].kind`, docs/PLAN.md 3.5). */
type InventoryKind = 'component' | 'directive' | 'pipe' | 'module' | 'service' | 'token' | 'guard' | 'resolver'
  | 'interceptor' | 'interface' | 'type' | 'enum' | 'class' | 'function' | 'constant';

/** The type of a relation edge. Reverse edges (used-by) are not stored: index `edges` by `to`. */
type InventoryEdgeType = 'extends' | 'implements' | 'imports' | 'uses-in-template' | 'host-directive' | 'injects'
  | 'provides' | 'content-query' | 'view-query' | 'input-type' | 'output-type' | 'member-type' | 'param-type'
  | 'return-type' | 'type-reference';

/** One top-level declaration. The fields after `deprecated` depend on the kind. */
interface InventoryEntity {
  id: string; name: string; kind: InventoryKind; isPublic: boolean;
  importFrom?: string; exportName?: string; path: string; line: number; summary?: string; deprecated?: boolean;
  /** A secondary entry point (`icons`), and the other entry points that export it (docs/MULTI-LIBRARY.md 5.3). */
  entryPoint?: string; alsoExportedFrom?: string[];
  /** component, directive: `entryId` is the library.json entry id (null for a base class with no selector). */
  selector?: string | null; entryId?: string | null; pipeName?: string | null;
  providedIn?: string; isAbstract?: boolean; isFunctional?: boolean;
  methods?: { name: string; signature: string; isStatic?: boolean }[];
  properties?: { name: string; type: string }[];
  /** interface: name, type, optional. enum: name, value. */
  members?: { name: string; type?: string; optional?: boolean; value?: string | number | null }[];
  type?: string; description?: string | null; signature?: string; definition?: string; initializer?: string;
}

/** A package class or token that an edge names, or a component that the config rules exclude. */
interface InventoryExternal { id: string; name: string; package: string; isExcluded?: boolean }

/** `via`: the member, input, output, property or parameter that gives the edge. */
interface InventoryEdge { from: string; to: string; type: InventoryEdgeType; via?: string }

interface InventoryCount { total: number; public: number; internal: number; deprecated: number; undocumented: number }

/** The library inventory (window.NEO_INVENTORY, data/inventory.js; the dashboard loads it when needed). */
interface Inventory {
  schemaVersion: string; name: string; version: string;
  kindGroups: { name: string; kinds: InventoryKind[] }[];
  stats: {
    byKind: Partial<Record<InventoryKind, InventoryCount>>;
    totals: InventoryCount & { edges: number; externals: number; unreferenced: number };
    edgesByType: Partial<Record<InventoryEdgeType, number>>;
    packages: Record<string, number>;
    unreferenced: string[];
    /** The `relations.exclude` result: how many external items the config hid, and the patterns (schema 0.6.0, optional). */
    hiddenExternals?: { count: number; patterns: string[] };
  };
  entities: InventoryEntity[]; externals: InventoryExternal[]; edges: InventoryEdge[];
  /** More than one library: the declarations of other libraries that the edges name (site ids). */
  crossRefs?: { id: string; name: string; kind: string; library: string; importFrom?: string }[];
}

/** Saved note offsets: component id -> note key -> offset in px. */
type NoteLayout = Record<string, Record<string, { dx: number; dy: number }>>;

/** The data scripts (data/*.js) set these before the modules run. */
interface Window {
  NEO_LIBRARY: Library;
  NEO_SIDECARS?: Record<string, any>;
  NEO_PREVIEW?: { canvas?: { color?: string; opacity?: number } };
  NEO_LAYOUT?: NoteLayout;
  /** Set by data/inventory.js; the URL is `meta[name="neo-data-inventory"]` in a build, else data/inventory.js. */
  NEO_INVENTORY?: Inventory;
  /** Set by data/guides.js (the guide index; js/guides/guide-load.js); the URL is `meta[name="neo-data-guides"]` in a build. */
  NEO_GUIDES?: import('./guides/guide-load.js').GuideIndex;
  /** Set by each data/guides/<slug>.js: the HTML of one guide. */
  NEO_GUIDE_PAGES?: Record<string, { html: string }>;
  /** The theme of the config and the accent swatches (set by the head script that the tools inline, prototype/tools/theme/). */
  NEO_THEME?: {
    mode: 'light' | 'dark' | 'auto';
    accent: string;
    siteLabel: string;
    isAccentLocked: boolean;
    presets: { id: string; label: string; light: string; dark: string }[];
  };
  /** Dev only (js/dev-client/dev-client.js): the hook of the live checks. */
  neoDocsDev?: Record<string, unknown>;
}

/** A preview frame keeps the timer that shows it after its first paint (stage/live/frame-reveal.js). */
interface HTMLIFrameElement {
  revealTimer?: number;
}

/** One library of a site with more than one library (data/site.json `libraries[]`, docs/MULTI-LIBRARY.md 5.2). */
interface SiteLibrary {
  slug: string; name: string; version: string; title: string; description?: string; root: string; selectorPrefix?: string;
  entryPoints: { importPath: string; entryFile: string; exportCount: number; componentCount: number }[];
  dependsOn: string[];
  stats: { components: number; directives: number; declarations: number; guides: number;
    public?: number; undocumented?: number; deprecated?: number; unreferenced?: number };
  files: { library: string; inventory?: string; guides?: string; search?: string };
  reexports?: number;
}

/** The site index (window.NEO_SITE, data/site.js). Only with more than one library. */
interface SiteIndex {
  schemaVersion: string;
  workspace: { name: string; detectedFrom: string };
  libraries: SiteLibrary[];
  skipped: { root: string; reason: string }[];
  guides: { count: number; file?: string };
  relations?: { count: number; file: string };
  diagnostics: { level: 'warning' | 'error'; code: string; message: string }[];
}

/** One record of the search index of a library (data/libraries/<slug>/search.js). */
interface SearchRecord {
  id: string; kind: string; className: string; title?: string; selector: string; category: string;
  groupPath?: string[]; isPublic: boolean; deprecated?: boolean; importFrom?: string; entryPoint?: string; summary?: string;
}

/** The cross-library edges (data/relations.json): site ids at both ends, and the names of the nodes. */
interface SiteRelations {
  edges: InventoryEdge[];
  nodes: Record<string, { name: string; kind: string; isPublic: boolean; importFrom?: string }>;
}

interface Window {
  /** Set by data/site.js (and data/library.js) on a site with more than one library. */
  NEO_SITE?: SiteIndex;
  /** Set by each data/libraries/<slug>/search.js. */
  NEO_SEARCH?: Record<string, SearchRecord[]>;
}

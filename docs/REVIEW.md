# neo-docs review: prototype and PLAN.md

Date: 2026-12-03. Scope: `prototype/` (site, `tools/extract.cjs`, `tools/shots.cjs`) and `docs/PLAN.md`.
Review only. No file in `prototype/` or in the library repo was changed.

> Paths in the findings below are the paths of 2026-12-03. The tree changed on 2026-12-08
> (feature folders, ES modules, `prototype/tools/checks/`): see `CONTRIBUTING.md` for the
> current map. The "Fixed" table names the current paths.

## How this was checked

- Code standards checker on `prototype/`: **2 FAIL, 20 WARN** (20 files).
  - FAIL `prototype/js/` has 13 source files (limit 8).
  - FAIL `prototype/tools/extract.cjs` has 280 code lines (limit 200, no size exception).
  - WARN: 14 abbreviation or vague names (`btn`, `val`, `tmp`, `el`, `ts`, `obj`, `str`, `err`, `item`), 2 long functions (`readMember` 45 lines, `bindMockEvents` 54 lines).
- Extractor: a copy ran from the scratchpad (so `prototype/data` stayed untouched). Output is identical to the committed `data/library.json`: 143 components, 26 directives, 1,463 inputs, 150 outputs, 133 slots, 1 gap.
- Code viewer: the real `htmlFor` / `tsFor` from `js/codegen.js` ran in Node for all 169 entries, in two states: (a) the default state the page opens with, (b) every input changed. Each result was compiled with `ngc` 21.2.18, `strictTemplates: true`, against the library source (`paths` to `src/public-api.ts`).
  - **Default state: 49 of 169 snippets do not compile (29 %).** 29 fail on imports, 20 fail on the template.
  - **All inputs changed: 83 of 169 do not compile.**
- Markdown: the `renderMd` settings ran against marked 18.0.5 with hostile input.

---

## Blockers

### B1. Markdown HTML goes into the page with no sanitizing (stored XSS)

- `tools/extract.cjs:171-186` renders markdown with `marked`, which passes raw HTML through. `js/page.js:98` puts `entry.docs[i].html` into `innerHTML` (via `app.js:18` and `app.js:64`).
- Proven with the same renderer:
  - `Hi <img src=x onerror=alert(1)>` → `<img src=x onerror=alert(1)>` in the output.
  - `[a](javascript:alert(2))` → `<a href="javascript:alert(2)">`.
  - `` ```"><img/src=x/onerror=alert(3)> `` → `extract.cjs:177` puts the fence info string into `class="lang-${l}"` with no escaping, so the attribute breaks out.
- Any contributor to the library can run script on the docs origin with one `.md` file. Three real `.md` files in the library already hold raw HTML tags (`toggle-content.adr.md`, `empty-state/migration-guide.md`, `dialog.adr.md`).
- **Fix (prototype):** in `renderMd`, escape `l` before it goes into the class (`l.replace(/[^\w-]/g, '')`), and sanitize the final HTML with DOMPurify (`isomorphic-dompurify` in Node) before it is written to `library.json`. Allow only `http:`, `https:`, `mailto:` and relative URLs.
- **Fix (product):** PLAN §2.6 already names `rehype-sanitize`. Keep it, and add a test fixture with the three payloads above. Also set `clobberPrefix` deliberately, because `rehype-sanitize` prefixes ids with `user-content-` and breaks the TOC anchors (`page.js:92` uses `data-anchor` → `getElementById`).

### B2. Required inputs are left out of the generated code (18 components)

- `js/codegen.js:6-13` `changedInputs()` emits only inputs that differ from the default. A required input with no default has the value `''` (`util.js:44`), so it is never emitted.
- ngc result, default state: `NG8008 Required input ... must be specified` for 18 components, for example:
  - `acme-dialog-title-bar` (`title`), `acme-tile-button` (`title`, `message`), `acme-button-overlay-tab` (`id`, `label`), `acme-menu-item` (`label`), `acme-sort-button` (`options`), `acme-editor-toolbar` (`editor`, `editorOptions`).
- **Fix:** in `changedInputs`, keep every input with `i.required === true`. When it has no value, emit a sample by type (`'Text'`, `0`, `false`, the first option). For a non-primitive type, emit `[x]="x"` and add a typed field `protected readonly x: Type = /* TODO */;` to the host class. This is the same rule as PLAN §5.3 line 523. Apply it to the code viewer and to `get_usage` too.

### B3. Inputs with object types get a text box and a static string attribute

- `js/util.js:52-57` `inputKind()` returns `'text'` for every type that is not boolean, number or options. `codegen.js:20` then writes `name="value"`.
- ngc errors in the "inputs changed" state (152 in total), for example:
  - `acme-text-input`: `error="x"` → `Type 'string' is not assignable to type 'Info'`; `errorStateMatcher="x"` → `... 'ErrorStateMatcher'`.
  - 54 × `TemplateRef<...>`, 6 × `RteStyleOption[]`, plus `SortState`, `EmptyStateData`, function types.
- **Fix:** `inputKind` returns `'text'` only when the type text includes `string` (or is a string-literal union). For every other type return `'none'`: show no control, and do not emit the input. The product plan already has `ControlHint` `json` and `none` (PLAN §6.2); the prototype must follow it.

### B4. Generated imports name things the package does not export

`js/codegen.js:46-53` imports the class and every capitalized word of every output type from the library package. ngc results (default state, 29 entries):

| Cause | Example | Count |
| --- | --- | --- |
| Class not in the public API, imported anyway | `ColorPickerComponent`, `TimePickerComponent`, `TooltipDirective`, `SnackbarDemoComponent` | 20 entries |
| Generic type parameter leaks into the handler | `ButtonToggleGroupComponent<T>`: `onChange(event: T)` → `Cannot find name 'T'` | 7 entries |
| Type from another package imported from the library | `MatSlideToggleChange`, `StepperSelectionEvent` (`@angular/cdk/stepper`) | 2 entries |
| Wrapper type not stripped (multi-line) | `acme-auto-complete`: `OutputEmitterRef<{\n action ... }>` → imports `OutputEmitterRef` from the library | 1 entry |

- **Fix (prototype):**
  1. When `!entry.isPublic`, do not show an import that cannot compile. Show only the note with the file path, or hide the Copy button.
  2. Replace a type parameter of the class with `unknown` (the extractor must record `typeParameters` of the class).
  3. In the extractor, record the module of each referenced type (from the import declaration of the source file), and import from that module. Do not guess from capital letters.
  4. `extract.cjs:145` and `:132`: use the `s` flag (`/^OutputEmitterRef<([\s\S]*)>$/`), or better, read the type from the checker.
- **Fix (product):** add `imports: { name: string; module: string }[]` to `TypeRef` (PLAN §3.3 line 240) and `typeParameters: string[]` to `DirectiveEntity`.
- **Library issue (not neo-docs):** `atoms/tooltip/public-api.ts` exists but the root `src/public-api.ts` does not export it. `TooltipDirective` cannot be imported by consumers. The extractor is right here. Report it to the library owner.

### B5. The flagship `acme-text-input` snippet does not compile

- Default state: `NG8001: 'acme-error' is not a known element`. The preset content (`js/mocks.js:5`) uses `<acme-error>`, which is the directive `AcmeErrorDirective`. `tsFor` imports only the target class.
- **Fix:** in `tsFor`, parse the content (the same `<template>` parse as `projectContent`), match each element against the selectors of all entries, and add the matched public classes to `imports` and to the import line.
- Also missing for this component: it is a `ControlValueAccessor`, so real usage needs `[formControl]` (or `[(ngModel)]`) and `ReactiveFormsModule`. The snippet shows no value binding at all.

---

## Important

### I1. Extractor misses (checked against the source)

| # | Miss | Where | Evidence | Fix |
| --- | --- | --- | --- | --- |
| 1 | `inputs: [...]` / `outputs: [...]` in decorator metadata are not read | `extract.cjs:188-207` reads only members | `TooltipDirective` (`[acmeTooltip]`) has **0 inputs**; the source has 7 aliased inputs (`message` → `acmeTooltip`, `position` → `acmeTooltipPosition`, ...) | Read `objProp(meta, 'inputs')`, accept strings `'a: b'` and objects `{ name, alias, required, transform }`. Types of inherited external members need the `.d.ts` (PLAN §2.4). |
| 2 | Type aliases and enums are keyed by bare name, last one wins | `extract.cjs:38-49` | Two `BadgeSize` aliases exist: `atoms/buttons/button/button.model.ts:166` (`'small' \| 'medium'`) and `models/enumeration.model.ts:86` (`'small' \| 'medium' \| 'large'`). `acme-button` gets 3 options; ngc: `Type '"large"' is not assignable to type 'BadgeSize'`. Same for `BadgePosition` (`"after above"`). | Resolve the type through the import of the file that uses it (or use `ts.createProgram` + `checker.getTypeAtLocation`). The `classes` map (`:189`) has the same risk. |
| 3 | `model()` has no `<name>Change` output | `extract.cjs:156`; `codegen.js:35-36` | 69 models in the library; `showEditor` on `acme-text-input` gives `[showEditor]="true"`, never `[(showEditor)]`. | Add an output `{ name: name + 'Change', fromModel: name }`. In codegen, emit `[(x)]="x"` and a `protected readonly x = signal(value)` field. |
| 4 | Write type of a transform is lost | `extract.cjs:143,154` | `maxFileSize = input<number, number \| string>(0, { transform: parseFileSize })` → type `number`; the binding also accepts `'5MB'`. | Keep `call.typeArguments[1]` as `writeType`; for `booleanAttribute` / `numberAttribute` set `unknown`. |
| 5 | Declared type regex breaks on nested generics | `extract.cjs:154` | `(.*?)(,.*)?` cuts `InputSignal<Map<string, number>>` to `Map<string`. | Use the checker, or a bracket-depth split. |
| 6 | Directive where the input name equals the selector attribute | `codegen.js:24-31` | `mat-calendar[acmeWeekNumberColumn]` with `acmeWeekNumberColumn: boolean`: `<mat-calendar acmeWeekNumberColumn>` binds `''` → `Type 'string' is not assignable to type 'boolean'`. The host `mat-calendar` is also not imported. | When an input matches the selector attribute and its type has no `string`, emit `[attr]="true"`. Record the host element and its import for element-qualified selectors. |
| 7 | Content queries are not reported | — | `acme-stepper` reports 0 slots; it uses `contentChildren(StepLabelDirective)` and `contentChildren(StepContentDirective)`. A reader cannot learn how to fill it. | Read `contentChild(ren)` calls and `@ContentChild(ren)`; show them with the slots (PLAN §2.3 already plans this). |
| 8 | Slots in HTML comments are counted | `extract.cjs:159-169` | Regex scan; `<!-- <ng-content select="x"> -->` becomes a slot. | Strip comments first, or use `parseTemplate` (PLAN §2.2). |
| 9 | Public API: renamed and namespace exports | `extract.cjs:221-236` | `export { A as B }` stores `B` (class is `A`); `export * as ns` is ignored; local `import {X}; export {X}` is ignored. Not hit by this library today. | Use `checker.getExportsOfModule` (PLAN §2.2 step 5). |
| 10 | `hostDirectives` not read | — | `DialogTitleBarComponent` (`MatDialogTitle`), `DialogActionsComponent` (`MatDialogActions`). No exposed inputs today, so no data is lost now. | Read `hostDirectives[].inputs/outputs` (PLAN §2.3 has it). |
| 11 | Uses the internal `node.jsDoc` property | `extract.cjs:75-79` | Not public TypeScript API; `sf` parameter is unused. | `ts.getJSDocCommentsAndTags(node)`. |

Correct on spot checks: `acme-text-input` (31 signal inputs + 1 model, 5 outputs, slot `acme-error, [errorMessage]`, enum default `InputTextMode.WRITE_ONLY` → `WRITE_ONLY`), `acme-button-overlay-tabbed` (inherits 27 inputs and 2 outputs from `ButtonOverlayBase`, marked `inheritedFrom`), `acmeChangeFontSize` (legacy `@Input()` including a setter), `acmeFallbackImage` (signal alias `acmeFallbackImage`), `acme-stepper` (`transform: booleanAttribute`, type `boolean`), `acme-button-overlay-tab` (inline template, `<ng-content />` inside `<ng-template>`), `input.required` (33 found).

### I2. Code viewer: smaller correctness problems

- `codegen.js:61-72`: content goes into a TypeScript template literal with no escaping. A backtick or `${` in the content editor breaks the TS file. Escape `` ` ``, `\` and `${`.
- `codegen.js:20`: a static attribute value with `{{ }}` becomes an interpolation in Angular. Use `[x]="'...'"` when the value has `{{`.
- `codegen.js:36` and `:56-58`: a handler name is `on` + output name. An output alias with a dash (allowed by Angular) gives an invalid method name. Convert to camel case.
- `codegen.js:57`: `event: unknown` is fine, but `any` payloads (8 outputs, e.g. `acmeDragDropFile`) give `event: any`, which fails `noImplicitAny`-style lint rules in many apps. Use `unknown`.

### I3. Copy to clipboard reports success when it fails

- `js/util.js:84-96`: when `navigator.clipboard.writeText` fails (for example on `file://` or an http origin), the fallback `execCommand('copy')` result is not checked, and the toast always says "Code copied". `ai.js:17` (MCP config) also says "Code copied".
- **Fix:** check the return value of `execCommand`; on failure show "Copy failed. Select the code and press Ctrl+C." Pass the toast text from the caller ("Config copied").

### I4. PLAN.md: wrong or risky technical claims

| # | Line | Claim | Problem | Fix |
| --- | --- | --- | --- | --- |
| 1 | 470 | "Same origin is needed because components use `localStorage`" | Only an **opaque** origin (sandbox without `allow-same-origin`) loses `localStorage`. A separate real origin (for example `preview.<host>`) has its own storage. Same origin gives preview code full access to the shell DOM, cookies and storage. | Prefer a separate origin for the preview when the host allows it; keep same origin as the fallback for single-origin static hosts, and say so. |
| 2 | 535-539 | Shared-link templates are made safe by a denylist (`<script>`, `on*`, `[innerHTML]`, ...) | The library itself ships HTML sinks (for example `directives/style-inner-html.directive.ts`; rich text inputs). A template that uses a library directive bypasses the denylist. With a same-origin preview (#1), that is XSS on the docs site. | Treat shared-link code as untrusted: run it only in a separate-origin preview, or only with the `nodes` strategy plus DOMPurify. Keep "click to run". |
| 3 | 20, 433 vs 1022 | Decision 4 and config: `playground.compiler: 'jit'` is the default. Section 11 #4: "The default is the nodes strategy; JIT is opt-in (`playground.jit: true`)" | Two different defaults and two different config keys. | Pick one (section 11 is safer) and update §0, §4, §5.3, §8.4. |
| 4 | 499 | "Make a standalone host component at runtime" | If the host class is written with `@Component` in source, ngtsc compiles it AOT at build time and fails on the dynamic template. | Create it with `Component({...})(class {})` (or `ɵcompileComponent`) in the lazy chunk, after `await import('@angular/compiler')`. Prove it in a **production** build: `@angular/build` sets `ngJitMode: false` for AOT (`application-code-bundle.js:466`). In core 21.2 that flag guards only `compileNgModuleFactory`, so it should work, but the M0 spike (line 905) must test `ng build`, not only `ng serve`. |
| 5 | 498-505 | Direct strategy: "`setInput` only for inputs that have a value" | A required input with no value throws `NG0950` at the first read. The required-sample rule (line 523) is written only for the template strategy. | Apply the required-sample rule to every strategy. For `model()` inputs use `twoWayBinding` so the notes see changes. |
| 6 | 76 | "`parseTemplate()` from `@angular/compiler` (public API)" | `@angular/compiler` has no public API guarantee; `parseTemplate` changes between majors. | Put it behind the same version adapter as ngtsc (§2.4). |
| 7 | 70 | Load the compiler with `createRequire(repoRoot)` | `@angular/compiler-cli` is ESM only (`"type": "module"`). `require()` of it depends on Node's `require(esm)` support. | Use `createRequire(repoRoot).resolve(...)` for the path, then `await import(pathToFileURL(path))`. |
| 8 | 532, 790 | CSP: only `'unsafe-eval'` is named | Angular component styles are inline `<style>` tags (need `style-src 'unsafe-inline'` or a nonce through `CSP_NONCE`; a static host cannot make a per-request nonce). shiki's CSS-variable themes write `style=""` attributes. | List the full CSP for the shell and for the preview. Use shiki class output (no `style` attributes) in the shell. |
| 9 | 817, 824 | MCP: "streamable HTTP when the docs site is served"; "Both run from the static build output" | A static host (GitHub Pages, S3) cannot answer MCP HTTP requests. Streamable HTTP needs a server. | Say: stdio reads the static output; HTTP only from `neo-docs serve` or a small server. For HTTP: bind to `127.0.0.1` by default and check the `Origin` header (the MCP spec asks for this against DNS rebinding). |
| 10 | 45 vs prototype | "57 `.md` files" | The prototype finds 69 attached files. | Re-count in M1 and use one number. |

### I5. MCP and skills: gaps

- **The prototype config is unsafe.** `js/ai.js:2` tells users to run `npx neo-docs mcp`. The package is `@ng-nomads/neo-docs`. When it is not installed locally, `npx neo-docs` downloads the unrelated npm package named `neo-docs` and runs it. **Fix:** `npx -y @ng-nomads/neo-docs mcp --data <path or URL to data/>`, and add the `--data` argument to the plan (the server must know which library and which version).
- `get_usage` returns the same code as the code viewer, so it has all the B2–B5 bugs. An assistant will copy code that does not compile. Add an acceptance test: every `get_usage` result for every entity compiles with `strictTemplates` (the scratch harness used for this review does that in about one minute).
- Missing tools: `get_type(name)` (an assistant needs `Info`, `InputTextMode`, `ButtonOverlayTabChange<T>` to write correct code), and optionally `check_usage(template)` that runs the template type-check.
- Size: `get_component` for a large entity can be big (`acme-button-overlay-tabbed` has 34 inputs). Add a `fields` filter or a short and a full form; give limits.
- Tool annotations: mark all tools `readOnlyHint: true`. Give each tool an input JSON Schema in the plan.
- Prompt injection: `get_docs` returns library markdown written by any contributor. Return plain text (no HTML), and say in the tool description that the text is reference data, not instructions.
- Versions: say which library version the server serves, and add `library_info` (name, version, Angular version, import name).
- Skills: say where the skill goes. Writing to `.claude/skills` **in the library repo** helps library authors, not consumer apps. Ship the skill in the npm package (or as a downloadable folder in the static site) and document how a consumer installs it. Keep `SKILL.md` `name` lowercase-hyphen and `description` short, with the "when to use" words in it.

---

## Should fix: structure and readability (owner standards)

| Finding | File:line | Rule | Fix |
| --- | --- | --- | --- |
| Flat folder with 13 files | `prototype/js/` | max 8 files | `js/core/` (state, dom, copy), `js/shell/` (app, tree, search, ai), `js/page/` (page, codegen), `js/stage/` (anatomy, wires, controls), `js/playground/` (playground, mocks, mock-events). |
| Dumping-ground file name | `js/util.js` | no `util` | Split by topic: `state.js` (state, `valuesOf`, `contentOf`, `parseDefault`, `inputKind`), `dom.js` (`$`, `$$`, `esc`, `isTyping`), `copy-text.js` (`copyText`, `toast`). |
| 280-line file, script with no functions at the top level | `tools/extract.cjs` | ≤ 200 lines; one job per file | `tools/extract/`: `read-source-files.cjs`, `read-type-index.cjs`, `read-member.cjs`, `read-slots.cjs`, `read-public-api.cjs`, `render-markdown.cjs`, `write-library.cjs`, and a 30-line `main.cjs`. |
| Long function | `extract.cjs:113` `readMember` (45 lines); `js/mock-events.js:2` (54 lines) | ≤ 40 lines | Split `readMember` into `readDecoratorInput`, `readDecoratorOutput`, `readSignalMember`. |
| Long one-line arrow with 4 jobs | `extract.cjs:259` (`strip`) | simple code | A named function `addControlFacts(member)` with early returns. |
| `package.json` read twice | `extract.cjs:239` and `:294` | no duplication | Read once. |
| Unclear expression | `extract.cjs:280` `segs.slice(1, -2)` | names say what | Name it: `const subFolder = ...` with a one-line why comment. |
| Abbreviations and vague names | `btn`, `val`, `tmp`, `el`, `ts`, `obj`, `str`, `errText`, `item` (checker WARN list) | STE names | `button`, `value`, `scratch`, `element`, `typescript`, `objectLiteral`, `stringValue`, `errorText`, `entry`. |
| Library-specific values in shared code | `js/app.js:2` (`DEFAULT_ID = 'acme-text-input'`), `js/util.js:5-11` (`CATEGORY`), `js/playground.js:23` (`entry.id === 'acme-text-input'`) | site values in one config file | Move to `js/site-config.js`. |
| Inline styles in markup strings | `page.js:77-78`, `playground.js` (`#evList`), `mocks.js:70` | CSS in CSS files | Move to `page.css` / `stage.css`. |
| No dead functions found | all `js/*.js` | — | — |

## Nits

- `extract.cjs:174`: `.replace('html', 'markup')` replaces a substring (`xhtml` → `xmarkup`). Use `/^html$/`.
- `extract.cjs:180-184`: duplicate heading ids are not made unique; the second `## Usage` link goes to the first.
- `extract.cjs:269-270`: id collision adds the class name, so the id depends on file order. Use a stable rule (PLAN §3.2 already does).
- `extract.cjs:51`: Material types are hand-copied (`EXTERNAL`). They go stale on a Material update; the product reads `.d.ts` (fine for a throwaway).
- 20 entries are not public; 2 of them are library demo components (`SnackbarDemoComponent`, `SnackbarUsageExampleComponent`). Hide non-public entries from the tree by default, or mark them clearly.
- `tools/shots.cjs`: fine for a throwaway; it needs a server on `:8888` that is not started by the script. Say so in its header.

## Suggested order

1. B1 (sanitize markdown, escape fence info) and I5 first bullet (`npx` package name). Both are security.
2. B2–B5 in `codegen.js` and the extractor, with the compile harness as a regression test.
3. I1 items 1–3 (metadata inputs, alias collisions, model change outputs).
4. Update PLAN.md for I4 and I5.
5. Restructure folders after the designer's work lands, one move per commit.

---

## Plan status

Date: 2026-12-03. PLAN.md is now draft v2. Each PLAN finding of this review and how it was resolved:

| Finding | Resolution in PLAN.md |
| --- | --- |
| I4 #1 same-origin preview | Decision: sandboxed iframe, opaque origin, `postMessage` only (`preview.isolation: 'sandbox'`). Separate origin is an option; same origin is an escape hatch with shared links and JIT off. In-memory storage shim; `Access-Control-Allow-Origin: *` for `/preview/*`. §0, §4, §5.1, §5.5, §8.4, §10 (M0, M3), §11 #6. |
| I4 #2 denylist as security | The sandbox is the boundary. The denylist is now a lint, not a control. Shared links: click to run, nodes + DOMPurify by default. Trust table in new §5.7. Test with a library HTML directive in M4. |
| I4 #3 JIT default and config keys | One rule everywhere: strict CSP, nodes strategy, opt-in `playground.jit: true`. `playground.compiler` removed. §0, §4, §5.3, §5.7, §8.4, §10, §11 #4. |
| I4 #4 runtime host component | `Component({...})(class {})` after `await import('@angular/compiler')`; M0 tests a production `ng build`. §5.3, M0. |
| I4 #5 required inputs in the direct strategy | Required-sample rule for every strategy, the code viewer and `get_usage`; `twoWayBinding` for `model()`. §5.3. |
| I4 #6 `parseTemplate` not public API | Behind the version adapter (`readTemplate`). §2.2, §2.4. |
| I4 #7 `require` of ESM `compiler-cli` | `import-meta-resolve` from the repo root, then `await import()`, then a version adapter (`LoadedCompiler`). §2.2, §2.4, M0. |
| I4 #8 incomplete CSP | Full shell and preview policies as `<meta>` tags; `style-src 'unsafe-inline'` (no nonce on static hosts); shiki class output. §5.7. |
| I4 #9 MCP HTTP on a static host | Said plainly: a static host cannot serve MCP. stdio reads the built `data/` (local or URL); HTTP only from `neo-docs serve` or `neo-docs mcp --http`, bound to `127.0.0.1`, `Origin` checked. §8.1, §8.4, §8.5, §11 #7. |
| I4 #10 `.md` count | §1 says 69 (prototype) vs 57 (survey); M1 re-counts. |
| I5 `npx neo-docs` | Package `@ng-nomads/neo-docs`, bin `neo-docs`; every `npx` uses the scoped name; pinned version and `--data` in the editor config. §0, §8.1, §8.3, §8.5. |
| I5 MCP gaps | Added `library_info`, `get_type`, `detail`/`fields`, 20 KB limit, input schemas, `readOnlyHint`, plain-text `get_docs` with a "data, not instructions" note, `get_usage` compile test; `check_usage` later. §8.5. |
| I5 skill location | Written to `<outDir>/ai/skills/` and `neo-docs skill --out`, for consumer apps, not the library's `.claude/skills`. Install steps and naming rules. §8.5. |
| B1 (product) markdown XSS | Sanitize last in the pipeline (`rehype-sanitize`), URL scheme allowlist, escaped fence language, deliberate `clobberPrefix`, three-payload fixture. §2.6, §5.7, M1. |
| B2–B5, I1 #6, I2, I3 code viewer | Requirements C1–C9 with acceptance tests, including the ngc `strictTemplates` CI job; shared `neo-docs-codegen` package for the viewer and `get_usage`; copy-failure message. §7.4, §7.6, §9, M3. |
| B4 (product) schema | `TypeRef.imports` and `DirectiveEntity.typeParameters`. §2.3, §3.3. |
| I1 extractor misses | Requirements E1–E10 with tests (metadata inputs/outputs, `hostDirectives`, types by checker, write types, content queries, model change, nested generics, wrappers, renamed exports, JSDoc API). §2.2, §2.3.1, M1. |
| Nit: non-public entries in the tree | Hidden by default, "Internal" label when shown. §7.6. |

Not in PLAN.md scope: the prototype fixes (B1–B5 prototype parts, I1–I3 code, structure table, other nits) and the library issue (`TooltipDirective` not exported).

---

## Prototype status

Date: 2026-12-03. The prototype fixes of this review are applied in `prototype/`. The library repo was only read.

### Compile gate (C8)

Harness: `prototype/tools/checks/compile-check/` (see its `README.md`). It runs the site's own code generator in Node, writes every snippet, and compiles them with the Angular compiler API (`strictTemplates`) against the library source. It runs every diagnostic stage, so template errors show even when TypeScript errors exist (plain `ngc` stops after TypeScript errors). Run: `node tools/compile-check/run-compile-check.cjs` from `prototype/` (about 5 s).

| State | Before (review) | After, `strict` off (as in the review) | After, `strict` on |
| --- | --- | --- | --- |
| Default state, 169 snippets | 49 fail | **0 fail** | **0 fail** |
| Every input changed, 169 snippets | 83 fail | **0 fail** | **0 fail** |
| Escape check (backtick, `${`, backslash in content) | not checked | passes | passes |

The 20 entries that the package does not export are compiled through an import from their source file, so the rest of their snippet is checked too. The site shows them with a warning and no Copy on the TypeScript tab.

### Library issues (not neo-docs; report to the library owner)

| Issue | Where | Effect in the docs |
| --- | --- | --- |
| 20 classes are not exported from `src/public-api.ts`, among them `TooltipDirective` (`atoms/tooltip/public-api.ts` exists but the root does not export it), `ColorPickerComponent`, `TimePickerComponent`, `SlideToggleComponent`, `LinkButtonComponent`, `ProgressSpinnerComponent`, and two demo components (`SnackbarDemoComponent`, `SnackbarUsageExampleComponent`). Full list: output of the compile check. | `src/public-api.ts` | "Internal" label in the tree, "Not exported. Apps cannot import it." on the TypeScript tab, no Copy. |
| Enums used by public inputs are not exported: `OverlayCardOpenState` (`acme-overlay-card-alert` `menuState`), `MultiLineViewMode`. | `src/public-api.ts` | The code shows a comment "… is not exported, so apps cannot set …" instead of a binding. |
| Two `BadgeSize` and two `BadgePosition` types with different members. | `button.model.ts`, `models/enumeration.model.ts` | None now: the checker resolves the one each file imports. A naming risk for consumers. |
| The library's own templates have 29 errors under `strictTemplates` (669 with `strict` on), for example `checkbox.component.html` NG8007, `list-item.component.html` TS2345, `radio-button.component.html` TS2339. | library templates | None for the snippets (counted apart). Apps with `strictTemplates` do not see them, because they use the built package. |

### Each finding

| Finding | Status | What changed |
| --- | --- | --- |
| B1 markdown XSS | Fixed | `tools/extract/markdown/sanitize-html.cjs`: raw HTML keeps only a tag allowlist with no attributes, every other tag becomes text; `href`/`src` only `http`, `https`, `mailto`, relative (control characters removed first); fence language keeps `[\w-]` and is used only for a known Prism language. `render-markdown.test.cjs` proves the three payloads plus five more. Product item (`rehype-sanitize`, `clobberPrefix`) stays in PLAN §2.6. |
| B2 required inputs | Fixed | Required inputs are always emitted. A required input starts with a sample (`'Title'`, `0`, `false`, the first option, the JSON sample). A required input with no control gets `[x]="x"` and `protected readonly x!: Type; // Set a value.` |
| B3 object inputs | Fixed | The extractor gives each input a `control` from the checker type: `boolean`, `number`, `text` (a plain string fits), `options` (literal union or enum), `json` (plain data, with a sample), `none`. No object gets a text box. Static attribute only when the write type takes a string and the value has no `{{`. |
| B4 imports | Fixed | Class imports only from the public API (with its export name). Types are imported from the module the library imports them from (`StepperSelectionEvent` from `@angular/cdk/stepper`), never guessed from capital letters. A type with a name the package does not export is read through the class (`ReturnType<Class['input']>`) or becomes `unknown`. Class type parameters become `unknown` with "T is generic. Use your type." `OutputEmitterRef` is unwrapped by the checker. |
| B4 library issue `TooltipDirective` | Library issue | See the table above. |
| B5 `acme-text-input` | Fixed | Projected content is matched against all selectors: `<acme-error>` imports `AcmeErrorDirective`. A form control (ControlValueAccessor) gets `[formControl]="control"`, a `FormControl` field and `ReactiveFormsModule`. |
| I1 #1 metadata inputs/outputs (E1) | Fixed | String and object forms; types from the checker, also for an external base (`TooltipDirective`: 7 inputs). |
| I1 #2 duplicate type names (E3) | Fixed | Types come from `ts.createProgram` + checker. `acme-button` `badgeSize`: `small`, `medium`. |
| I1 #3 `model()` change output (E6) | Fixed | `xChange` output (`api: 'model'`, `fromModel`). Code: `[(x)]="x"` and `protected readonly x = signal<Type>(value)`. |
| I1 #4 write type (E4) | Fixed | Read and write types from the `InputSignalWithTransform` brands; decorator transforms from the first parameter. `maxFileSize`: `number`, accepts `string \| number`. |
| I1 #5 nested generics (E7) | Fixed | All types are printed by the checker. No regex split. |
| I1 #6 selector input `[attr]` | Fixed | `mat-calendar[acmeWeekNumberColumn]` gives `<mat-calendar [acmeWeekNumberColumn]="true">` and imports `MatDatepickerModule` (from `SITE.externalElements`). |
| I1 #7 content queries (E5) | Fixed | `contentChild(ren)` and `@ContentChild(ren)`, with predicate, `descendants`, and the selector of a library predicate. Shown in the Slots tab ("Fill with `[acmeStepLabel]`, one or more"). 32 queries found. |
| I1 #8 slots in comments | Fixed | Comments are removed before the scan. |
| I1 #9 renamed exports (E9) | Fixed, partly | `checker.getExportsOfModule` gives the export name of each declaration. Members of `export * as ns` are not marked public (not used by this library). |
| I1 #10 `hostDirectives` (E2) | Fixed | Exposed inputs and outputs are read with their aliases; `hostDirectives` lists the classes (`DialogTitleBarComponent`: `MatDialogTitle`). |
| I1 #11 `node.jsDoc` (E10) | Fixed | `ts.getJSDocCommentsAndTags` and `ts.getJSDocDeprecatedTag`. |
| I2 template literal escaping (C9) | Fixed | `` ` ``, `\` and `${` are escaped; the compile check proves it. |
| I2 `{{` in a static value | Fixed | Becomes `[x]="'…'"`. |
| I2 dashed output aliases | Fixed | Handler names are camel case (`onValueChange`). |
| I2 `any` payloads | Fixed | `unknown`. |
| I3 copy reports success on failure | Fixed | `execCommand` result is checked; failure shows "Copy failed. Select the code and press Ctrl+C."; the MCP dialog says "Config copied". |
| I4 PLAN claims | Fixed in PLAN v2 | See "Plan status". |
| I5 `npx neo-docs` | Fixed | Dialog config: `npx -y @ng-nomads/neo-docs@1.0.0 mcp --data <this site>/data/` (package in `js/core/site-config.js`). |
| I5 other MCP and skill gaps | Deferred | Product work (PLAN §8.5); the prototype has no MCP server. |
| Structure: flat `js/` (13 files) | Fixed | One folder per feature (`js/core`, `js/code-generator`, `js/code-viewer`, `js/stage` with sub-folders, `js/page`, `js/playground`, `js/shell`, ...); at most 8 files per folder; ES modules with one entry, `js/main.js`. |
| Structure: `util.js` dumping ground | Fixed | `core/library-state.js`, `core/dom.js`, `core/copy-text.js`. |
| Structure: `extract.cjs` 280 lines | Fixed | `tools/extract/` with `program/`, `types/`, `classes/`, `markdown/`; `main.cjs` is the entry. |
| Structure: long functions, vague names | Fixed | `readMember` and `bindMockEvents` split; checker WARNs fixed (see counts below). |
| Structure: site values in code | Fixed | `js/core/site-config.js`: default page, categories, content hints, external elements, MCP package. |
| Structure: inline styles | Fixed | Moved to `css/page/` and `css/stage/stage.css` (the `--tilt` CSS variable stays inline: it is data). |
| Nit: `.replace('html', …)` | Fixed | Exact language map. |
| Nit: duplicate heading ids | Fixed | `usage`, `usage-1`. |
| Nit: id depends on file order | Fixed | Ids are given in file-path order. |
| Nit: hand-copied Material types | Fixed | The checker reads them from the `.d.ts`. |
| Nit: non-public entries in the tree | Partly | Shown with an "Internal" label. Hidden by default is deferred to the product (`navigation.showHidden`, PLAN §7.6), so the 20 pages stay reachable in the prototype. |
| Nit: `shots.cjs` needs a server | Fixed | Said in its header (now `tools/checks/live-checks/screenshots/take-shots.cjs`). |
| `clobberPrefix` on heading ids | Deferred | Product pipeline (`rehype-sanitize`, PLAN §2.6). The prototype sanitizer drops all attributes of raw HTML, so no `id` from markdown reaches the page. |

### Code standards checker

| Scope | Before | After |
| --- | --- | --- |
| `prototype/js`, `prototype/tools` | 2 FAIL, 21 WARN (15 files) | **0 FAIL, 0 WARN** (57 files) |

### Screens

`node tools/shots.cjs` ran with no page errors. `overview-hero.png`, `playground.png` and `overview-docs.png` match the earlier shots (only change: the "Internal" label in the tree). `code.png` shows the corrected `acme-text-input` TypeScript: `FormControl` and `ReactiveFormsModule`, `AcmeErrorDirective` in the imports, typed handlers for `InputTextChangeEvent` and `InputTextRejectEvent`.

/*
 * `uses-in-template` edges: the components, directives and pipes that a component template uses.
 * The template is parsed with Angular's own parser and matched with its SelectorMatcher:
 *   - library selectors and pipe names (every library component, directive and pipe);
 *   - selectors and pipe names of classes of other documented libraries in `imports` (from source);
 *   - package selectors and pipe names of the classes in the component's `imports`
 *     (external-scope.cjs reads them, and the exports of imported NgModules, from the .d.ts files).
 * A template that does not parse gives no edges (the docs check reports template errors).
 * A parse is kept by file and template text: the dev extract worker parses only changed templates.
 */
const { loadAngularCompiler } = require('../../examples/resolve/load-angular-compiler.cjs');
const { readMetadata } = require('../../classes/read-metadata.cjs');
const { createExternalScope } = require('./external-scope.cjs');

const parsedTemplates = new Map();

/** compiler.parseTemplate, kept while the template text and the compiler are the same. */
function parseOnce(compiler, template, file) {
  const kept = parsedTemplates.get(file);
  if (kept && kept.template === template && kept.compiler === compiler) return kept.parsed;
  const parsed = compiler.parseTemplate(template, file, { preserveWhitespaces: false });
  parsedTemplates.set(file, { template, compiler, parsed });
  return parsed;
}

/** A matcher with `targets`: [{ selector, id }]; null when a selector does not parse. */
function makeMatcher(compiler, targets) {
  const matcher = new compiler.SelectorMatcher();
  for (const { selector, id } of targets) {
    try {
      matcher.addSelectables(compiler.CssSelector.parse(selector), id);
    } catch (error) {
      // An odd selector only means fewer edges; the docs check reports selector problems.
    }
  }
  return matcher;
}

function createCollector(compiler) {
  return class TemplateCollector extends compiler.CombinedRecursiveAstVisitor {
    constructor(matchers, pipes) {
      super();
      this.matchers = matchers;
      this.pipes = pipes;
      this.ids = new Set();
    }

    addMatches(node) {
      const selector = compiler.createCssSelectorFromNode(node);
      this.matchers.forEach((matcher) => matcher.match(selector, (selectorMatch, id) => this.ids.add(id)));
    }

    visitElement(element) {
      this.addMatches(element);
      super.visitElement(element);
    }

    visitTemplate(template) {
      this.addMatches(template);
      super.visitTemplate(template);
    }

    visitPipe(ast, context) {
      const id = this.pipes.get(ast.name);
      if (id) this.ids.add(id);
      return super.visitPipe(ast, context);
    }
  };
}

/** A class of another documented library in `imports`: its selector or pipe name, read from source. */
function addForeign(imported, selectors, pipes) {
  const { found, siteId } = imported.foreign;
  if (found.selector) selectors.push({ selector: found.selector, id: siteId });
  if (found.record && found.record.pipeName) pipes.set(found.record.pipeName, siteId);
}

/** The selectors and pipe names of the declarables of one imported package class (an NgModule exports many). */
function addPackage(resolver, declarables, imported, { selectors, pipes }) {
  for (const declarable of declarables) {
    const target = resolver.targetOfSymbol(declarable.symbol, imported.moduleName);
    if (target && declarable.selector) selectors.push({ selector: declarable.selector, id: target.id });
    if (target && declarable.pipeName) pipes.set(declarable.pipeName, target.id);
  }
}

/**
 * @param context    { tools, resolver, edges }
 * @param foundList  every found declaration (with ids); `isExcluded` ones still match, as excluded nodes
 */
function createTemplateReader(context, foundList) {
  const { tools, resolver } = context;
  const { compiler } = loadAngularCompiler(tools.repoRoot);
  const scope = createExternalScope(tools);
  const idOf = (found) => (found.isExcluded ? resolver.targetOf(found.nameNode).id : found.id);
  const library = makeMatcher(compiler, foundList.filter((found) => found.selector).map((found) => ({ selector: found.selector, id: idOf(found) })));
  const libraryPipes = new Map(foundList.filter((found) => found.record && found.record.pipeName).map((found) => [found.record.pipeName, found.id]));
  const Collector = createCollector(compiler);

  /** The matcher and pipe names of the package classes in one `imports` array. */
  function packageScope(importedSymbols) {
    const selectors = [];
    const pipes = new Map(libraryPipes);
    for (const symbol of importedSymbols) {
      const imported = resolver.targetOfSymbol(symbol);
      if (imported && imported.foreign) addForeign(imported, selectors, pipes);
      if (imported && !imported.isLibrary) addPackage(resolver, scope.declarablesOf(symbol), imported, { selectors, pipes });
    }
    return { matcher: makeMatcher(compiler, selectors), pipes };
  }

  /** Adds the uses-in-template edges of one component. */
  function addTemplateEdges(found, importedSymbols) {
    const metadata = readMetadata(tools.syntax, tools.typescript, found.node, []);
    if (!metadata || !metadata.template) return;
    const parsed = parseOnce(compiler, metadata.template, found.node.getSourceFile().fileName);
    if ((parsed.errors || []).length) return;
    const { matcher, pipes } = packageScope(importedSymbols);
    const collector = new Collector([library, matcher], pipes);
    parsed.nodes.forEach((node) => node.visit(collector));
    collector.ids.forEach((id) => context.edges.add(found.id, id, 'uses-in-template'));
  }

  return { addTemplateEdges };
}

module.exports = { createTemplateReader };

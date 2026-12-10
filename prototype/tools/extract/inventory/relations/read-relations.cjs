/*
 * The relation graph of the inventory: forward edges `{ from, to, type, via? }` and the external
 * nodes they name. Reverse edges (used-by) are not stored: the shell makes them in one pass over
 * `edges` (docs/PLAN.md 3.5). Which reader runs depends on the kind of the declaration:
 *   class kinds   heritage, injects, queries, metadata (imports, host directives, providers),
 *                 template (components), member types (input/output types for docs entries);
 *   interface     heritage, member types;
 *   value kinds   (type, token, constant, function, functional guard) type references, injects.
 */
const { createTargetResolver, createEdgeList } = require('./resolve-target.cjs');
const { addClassCodeEdges, addHeritageEdges, addCallEdges } = require('./class-relations.cjs');
const { addDecoratorEdges } = require('./decorator-relations.cjs');
const { addClassMemberEdges, addInterfaceMemberEdges, addValueTypeEdges } = require('./type-relations.cjs');
const { createTemplateReader } = require('./template-relations.cjs');

/** property name -> 'input-type' | 'output-type' for the inputs and outputs of a docs entry. */
function bindingsOf(entry) {
  if (!entry) return null;
  const bindings = new Map();
  (entry.outputs || []).forEach((output) => bindings.set(output.property || output.name, 'output-type'));
  (entry.inputs || []).forEach((input) => bindings.set(input.property || input.name, 'input-type'));
  return bindings;
}

function readClassRelations(context, found, entriesById) {
  addClassCodeEdges(context, found);
  const imported = addDecoratorEdges(context, found);
  if (found.kind === 'component') context.templates.addTemplateEdges(found, imported);
  const isDeclarable = found.kind === 'component' || found.kind === 'directive';
  addClassMemberEdges(context, found, isDeclarable ? bindingsOf(entriesById.get(found.entryId)) || new Map() : null);
}

/**
 * @param tools        { typescript, checker, syntax, libraryDir, repoRoot, packageName, externalModules }
 * @param foundList    the inventory declarations (with ids)
 * @param excludedList components and directives that the config rules drop
 * @param entries      library entries (inputs and outputs give input-type / output-type)
 * @returns {{ edges, externals }}
 */
function readRelations(tools, foundList, excludedList, entries) {
  const byNode = new Map(foundList.map((found) => [found.node, found]));
  const excluded = new Map(excludedList.map((found) => [found.node, found]));
  const resolver = createTargetResolver(tools, byNode, excluded);
  const edges = createEdgeList();
  const context = { tools, resolver, edges };
  context.templates = createTemplateReader(context, [...foundList, ...excludedList]);
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const { typescript } = tools;
  for (const found of foundList) {
    if (typescript.isClassDeclaration(found.node)) readClassRelations(context, found, entriesById);
    else if (typescript.isInterfaceDeclaration(found.node)) {
      addHeritageEdges(context, found);
      addInterfaceMemberEdges(context, found);
    } else if (!typescript.isEnumDeclaration(found.node)) {
      addValueTypeEdges(context, found);
      addCallEdges(context, found);
    }
  }
  const list = edges.list();
  const named = new Set(list.map((edge) => edge.to));
  // The type readers also meet package types (Signal, Observable); keep only the nodes an edge names.
  return { edges: list, externals: resolver.listExternals().filter((external) => named.has(external.id)) };
}

module.exports = { readRelations };

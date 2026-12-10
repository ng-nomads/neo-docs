/* Builds one docs entry (component or directive) from its class, metadata, members and docs. */
const path = require('path');
const { resolveAlias } = require('./program/read-public-api.cjs');
const { readSlots } = require('./classes/read-slots.cjs');
const { readDocs } = require('./markdown/read-docs.cjs');
const { buildAnatomy } = require('./anatomy/build-anatomy.cjs');
const { addTemplateSamples } = require('./types/template-sample.cjs');
const { addEntryNeeds } = require('./render-needs/entry-needs.cjs');
const { readStoryArgs } = require('./stories/read-story-args.cjs');
const { readStoryTitle } = require('./stories/read-story-title.cjs');
const { readGroupTag } = require('./groups/read-group-tag.cjs');
const { resolveGroup } = require('./groups/resolve-group.cjs');
const { readGroupsConfig } = require('../../../preview/tools/read-groups-config.cjs');
const { extractTimer: timer } = require('../profile/phase-timer.cjs');
const { readFolderNames } = require('./select/skip-folders.cjs');
const { exportFields } = require('./program/export-fields.cjs');

/** Inputs and outputs that host directives expose on this class (E2). */
function readHostDirectiveMembers(tools, hostDirectives) {
  const { typescript, checker, resolver } = tools;
  const found = { names: [], inputs: [], outputs: [] };
  for (const host of hostDirectives) {
    const symbol = checker.getSymbolAtLocation(host.directiveNode);
    if (!symbol) continue;
    const target = resolveAlias(typescript, checker, symbol);
    const instanceType = checker.getDeclaredTypeOfSymbol(target);
    const source = { api: 'host-directive', hostDirective: target.name };
    found.names.push(target.name);
    host.inputs.forEach((binding) => found.inputs.push(resolver.resolveInput({ ...binding, ...source, kind: 'input' }, instanceType)));
    host.outputs.forEach((binding) => found.outputs.push(resolver.resolveOutput({ ...binding, ...source, kind: 'output' }, instanceType)));
  }
  return found;
}

/** The members declared in the class, plus the ones the decorator metadata lists. */
function collectMembers(tools, classNode, metadata) {
  const { memberReader, gaps } = tools;
  const { members, externalBase } = memberReader.readClassMembers(classNode);
  const inputMembers = members.filter((member) => member.kind === 'input' || member.kind === 'model');
  const outputMembers = members.filter((member) => member.kind === 'output');
  metadata.inputs.forEach((binding) => inputMembers.push({ ...binding, kind: 'input', api: 'metadata' }));
  metadata.outputs.forEach((binding) => outputMembers.push({ ...binding, kind: 'output', api: 'metadata' }));
  if (externalBase && !metadata.inputs.length) {
    gaps.push(`${classNode.name.text}: base class ${externalBase} is outside the library; only inputs in the metadata are read`);
  }
  return { members, inputMembers, outputMembers, externalBase };
}

function resolveMembers(tools, classNode, metadata) {
  const { resolver } = tools;
  const instanceType = resolver.instanceTypeOf(classNode);
  const { members, inputMembers, outputMembers, externalBase } = collectMembers(tools, classNode, metadata);
  const inputs = inputMembers.map((member) => resolver.resolveInput(member, instanceType));
  const outputs = outputMembers.map((member) => resolver.resolveOutput(member, instanceType));
  inputs.filter((input) => input.kind === 'model').forEach((input) => outputs.push(resolver.modelChangeOutput(input)));
  const hosts = readHostDirectiveMembers(tools, metadata.hostDirectives);
  return {
    inputs: [...inputs, ...hosts.inputs],
    outputs: [...outputs, ...hosts.outputs],
    hostDirectives: hosts.names,
    contentQueries: members.filter((member) => member.kind === 'query').map((member) => resolver.resolveQuery(member)),
    externalBase,
  };
}

function readBaseName(tools, classNode) {
  const { typescript } = tools;
  const clause = (classNode.heritageClauses || []).find((heritage) => heritage.token === typescript.SyntaxKind.ExtendsKeyword);
  return clause ? clause.types[0].expression.getText() : null;
}

/**
 * The anatomy with its sample sets. Samples: docs file args > story args (config `stories: false`
 * turns them off) > samples from the template (`any` inputs) and from the types.
 */
function buildSampledAnatomy(tools, { className, folder, metadata, inputs }) {
  const { sidecars, docsConfig, gaps } = tools;
  addTemplateSamples(inputs, metadata.template, docsConfig.samples || {});
  const tag = (metadata.selector.match(/^[a-zA-Z][\w-]*/) || [null])[0];
  const story = docsConfig.stories === false ? null : timer.measure('entries > stories', () => readStoryArgs(tools.typescript, folder, className, inputs, tag));
  return buildAnatomy({ className, inputs, sidecar: sidecars.get(className), story, config: docsConfig, gaps });
}

/** The group path (tag, then story title, else the folder) and the story display name of a class. */
function readGroup(tools, classNode, folder, className) {
  const groupsConfig = readGroupsConfig(tools.docsConfig.groups);
  const tagPath = readGroupTag(tools.typescript, classNode, groupsConfig.tag);
  const storyTitle = groupsConfig.fromStories ? timer.measure('entries > stories', () => readStoryTitle(tools.typescript, folder, className)) : null;
  return resolveGroup({ tagPath, storyTitle }, groupsConfig);
}

/**
 * The menu category and folder group of a file: its first folder under the source folder and the
 * folders between. A file of a secondary entry point outside the source folder (`../../icons/...`)
 * takes the sub-path of its entry point as category and has no folder group.
 */
function placeOf(tools, file, relativePath) {
  const segments = relativePath.split(path.sep);
  if (segments[0] !== '..') return { category: segments[0], group: segments.slice(1, -2).join('/') || null };
  const owner = tools.fileOwner.ownerOf(file);
  return { category: (owner && owner.subPath) || path.basename(path.dirname(file)), group: null };
}

/** The export name, import path and the optional export fields (entryPoint, alsoExportedFrom) of a class. */
function exportOfClass(tools, classNode, file) {
  const found = tools.publicApi.exportOf(tools.checker.getSymbolAtLocation(classNode.name));
  const owner = tools.fileOwner.ownerOf(file);
  const { importFrom = null, ...exportExtra } = exportFields(found, (owner && owner.subPath) || '');
  return { exportName: found ? found.name : null, importFrom, exportExtra };
}

function buildEntry(tools, classNode, metadata) {
  const { libraryDir, syntax, renderMarkdown } = tools;
  const file = classNode.getSourceFile().fileName;
  const relativePath = path.relative(libraryDir, file);
  const folder = path.dirname(file);
  const className = classNode.name.text;
  const { exportName, importFrom, exportExtra } = exportOfClass(tools, classNode, file);
  const members = timer.measure('entries > members (type checker)', () => resolveMembers(tools, classNode, metadata));
  const anatomy = buildSampledAnatomy(tools, { className, folder, metadata, inputs: members.inputs });
  const entry = {
    name: className.replace(/(Component|Directive)$/, '').replace(/([a-z])([A-Z])/g, '$1 $2'),
    className,
    exportName,
    kind: metadata.kind,
    isPublic: !!exportName,
    importFrom,
    ...exportExtra,
    selector: metadata.selector,
    // category: atoms/buttons/button/x.ts -> "atoms"; group: the folder between -> "buttons".
    ...placeOf(tools, file, relativePath),
    path: relativePath,
    ...readGroup(tools, classNode, folder, className),
    ...syntax.readDoc(classNode),
    extends: readBaseName(tools, classNode),
    typeParameters: (classNode.typeParameters || []).map((parameter) => parameter.name.text),
    isFormControl: metadata.isFormControl,
    hasStories: readFolderNames(folder).some((fileName) => fileName.endsWith('.stories.ts')),
    hostDirectives: members.hostDirectives,
    inputs: members.inputs,
    outputs: members.outputs,
    slots: readSlots(metadata.template),
    contentQueries: members.contentQueries,
    docs: timer.measure('entries > markdown docs', () => readDocs(folder, renderMarkdown)),
    anatomy,
  };
  timer.measure('entries > render needs', () => addEntryNeeds(tools, entry, classNode, metadata.template));
  return entry;
}

function createEntryBuilder(context, tools) {
  const allTools = { ...context, ...tools };
  return { buildEntry: (classNode, metadata) => buildEntry(allTools, classNode, metadata) };
}

module.exports = { createEntryBuilder };

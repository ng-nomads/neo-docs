/* Reads the inputs, outputs and queries of a class: its own members, the metadata and the host directives. */
const { resolveAlias } = require('../program/read-public-api.cjs');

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

module.exports = { resolveMembers };

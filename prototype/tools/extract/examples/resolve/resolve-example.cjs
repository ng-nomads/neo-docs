/*
 * Joins what the template uses and what the code uses into one import list for an example.
 * Template targets go into the component `imports: [...]`; code names are only imported.
 * Every explicit import line of the ts block is kept, and it wins for a template class too.
 * Order is fixed: @angular/* packages A-Z, then other packages A-Z, then the library; names A-Z.
 */

const groupRank = (from, packageName) => (from === packageName ? 2 : from.startsWith('@angular/') ? 0 : 1);

function sortImports(imports, packageName) {
  return imports.sort((first, second) => groupRank(first.from, packageName) - groupRank(second.from, packageName)
    || first.from.localeCompare(second.from) || first.name.localeCompare(second.name));
}

/**
 * @param usage        result of readTemplate (targets, problems)
 * @param code         result of analyzeCode for the ts block, or null
 * @param packageName  the library import path
 * Returns { imports: [{ name, from, inTemplate }], uses: [entryId], pipes: [name], problems }.
 */
function resolveExample(usage, code, packageName) {
  const byKey = new Map();
  const add = (name, from, inTemplate) => {
    const key = `${from} ${name}`;
    const known = byKey.get(key);
    if (known) known.inTemplate = known.inTemplate || inTemplate;
    else byKey.set(key, { name, from, inTemplate });
  };
  const explicitByName = code ? code.explicit : new Map();
  usage.targets.filter((target) => target.isPublic).forEach((target) => {
    const from = explicitByName.has(target.name) ? explicitByName.get(target.name) : target.from;
    add(target.name, from, true);
  });
  if (code) code.imports.forEach((from, name) => add(name, from, false));
  if (code) code.explicit.forEach((from, name) => add(name, from, false));
  const uses = [...new Set(usage.targets.filter((target) => target.entryId).map((target) => target.entryId))];
  const pipes = usage.targets.filter((target) => target.kind === 'pipe').map((target) => target.name);
  return {
    imports: sortImports([...byKey.values()], packageName),
    uses,
    pipes,
    problems: [...usage.problems, ...(code ? code.problems : [])],
  };
}

module.exports = { resolveExample, sortImports };

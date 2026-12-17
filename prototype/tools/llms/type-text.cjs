/**
 * The types of the library that a component uses, as TypeScript text. The declarations come from the
 * inventory (extract/inventory/). A type that names another library type brings that type too.
 */
const TYPE_KINDS = new Set(['interface', 'type', 'enum']);

const namesIn = (text) => String(text || '').match(/[A-Za-z_$][\w$]*/g) || [];
const literalOf = (value) => (typeof value === 'string' ? `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(value));

/** Type name -> declaration. A public declaration wins over an internal one with the same name. */
function indexTypes(inventory) {
  const index = new Map();
  (inventory.entities || []).filter((entity) => TYPE_KINDS.has(entity.kind)).forEach((entity) => {
    const known = index.get(entity.name);
    if (!known || (entity.isPublic && !known.isPublic)) index.set(entity.name, entity);
  });
  return index;
}

/** The type texts that a declaration names. */
const partsOf = (entity) => [entity.definition, ...(entity.kind === 'interface' ? (entity.members || []).map((member) => member.type) : [])];

/** The declarations that the type texts name, in the order of first use. */
function findTypes(index, typeTexts) {
  const found = new Map();
  const visit = (text) => namesIn(text).forEach((name) => {
    const entity = index.get(name);
    if (!entity || found.has(name)) return;
    found.set(name, entity);
    partsOf(entity).forEach(visit);
  });
  typeTexts.forEach(visit);
  return [...found.values()];
}

function enumMember(member) {
  return member.value === undefined || member.value === null ? `  ${member.name},` : `  ${member.name} = ${literalOf(member.value)},`;
}

/** One declaration as TypeScript. The extractor shortens a long definition with "…". */
function printType(entity) {
  const importNote = entity.isPublic ? `import from '${entity.importFrom}'` : 'not exported: do not import it';
  const note = `// ${entity.name}: ${importNote}`;
  if (entity.kind === 'enum') return [note, `enum ${entity.name} {`, ...(entity.members || []).map(enumMember), '}'].join('\n');
  if (entity.kind === 'type') return `${note}\ntype ${entity.name} = ${entity.definition};`;
  const members = (entity.members || []).map((member) => `  ${member.name}${member.optional ? '?' : ''}: ${member.type};`);
  return [note, `interface ${entity.name} {`, ...members, '}'].join('\n');
}

module.exports = { indexTypes, findTypes, printType };

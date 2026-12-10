/*
 * Samples from examples. An example whose template has exactly one root element, matched by a library
 * component, gives a sample set for that component (name = example title):
 *   - static attribute `label="Email"`      -> 'Email' (a boolean input: '' and 'true' -> true, 'false' -> false);
 *   - bound literal `[count]="3"`           -> 3 (strings, numbers, booleans, null, arrays, maps);
 *   - bound member `[mode]="mode"`          -> the literal the ts block or a json block gives `mode`;
 *     `Enum.KEY` gives KEY when the input type is that enum.
 * Other bindings (form controls, outputs, expressions) are not sample values; they are skipped.
 * Content that is plain text (`<acme-button>Save</acme-button>`) is kept as the sample content.
 */

/** The only root element of a template, or null. Whitespace text does not count. */
function findRootElement(compiler, nodes) {
  const roots = nodes.filter((node) => !(node instanceof compiler.TmplAstText && !node.value.trim()));
  return roots.length === 1 && roots[0] instanceof compiler.TmplAstElement ? roots[0] : null;
}

/** The library component that a root element is, or null. */
function rootComponentOf(compiler, index, nodes) {
  const element = findRootElement(compiler, nodes);
  if (!element) return null;
  const components = index.matchNode(element).filter((target) => target.source === 'library' && target.kind === 'component' && target.entryId);
  return components.length === 1 ? { element, entryId: components[0].entryId } : null;
}

function literalOfAst(compiler, ast) {
  if (ast instanceof compiler.ASTWithSource) return literalOfAst(compiler, ast.ast);
  if (ast instanceof compiler.LiteralPrimitive) return ast.value;
  if (ast instanceof compiler.LiteralArray) {
    const values = ast.expressions.map((item) => literalOfAst(compiler, item));
    return values.includes(undefined) ? undefined : values;
  }
  if (ast instanceof compiler.LiteralMap) {
    const values = ast.values.map((item) => literalOfAst(compiler, item));
    return values.includes(undefined) ? undefined : Object.fromEntries(ast.keys.map((key, at) => [key.key, values[at]]));
  }
  return undefined;
}

/** `[x]="member"` -> the name of the member, or null. */
function memberNameOf(compiler, ast) {
  const inner = ast instanceof compiler.ASTWithSource ? ast.ast : ast;
  const isOwn = inner instanceof compiler.PropertyRead
    && (inner.receiver instanceof compiler.ImplicitReceiver || inner.receiver instanceof compiler.ThisReceiver);
  return isOwn ? inner.name : null;
}

function valueOfMember(value, input) {
  if (value && typeof value === 'object' && value.enumRef) return input.enumName === value.enumRef ? value.key : undefined;
  return value;
}

function coerceStatic(value, input) {
  if (input.widget !== 'switch') return value;
  if (value === '' || value === 'true') return true;
  return value === 'false' ? false : value;
}

/**
 * @param members  Map member name -> literal (ts block and json blocks)
 * Returns { entryId, values, skipped: [input names], content } or null when the example has no single root component.
 */
function seedSample(compiler, index, nodes, entriesById, members) {
  const root = rootComponentOf(compiler, index, nodes);
  if (!root) return null;
  const inputs = new Map(entriesById.get(root.entryId).inputs.map((input) => [input.name, input]));
  const values = {};
  const skipped = [];
  const accept = (name, value) => {
    const input = inputs.get(name);
    if (value === undefined || (input.options && !input.options.includes(value))) skipped.push(name);
    else values[name] = value;
  };
  root.element.attributes.filter((attribute) => inputs.has(attribute.name)).forEach((attribute) => accept(attribute.name, coerceStatic(attribute.value, inputs.get(attribute.name))));
  root.element.inputs.filter((binding) => inputs.has(binding.name) && binding.type === compiler.BindingType.Property).forEach((binding) => {
    const member = memberNameOf(compiler, binding.value);
    const value = member ? valueOfMember(members.get(member), inputs.get(binding.name)) : literalOfAst(compiler, binding.value);
    accept(binding.name, value);
  });
  const isPlainText = root.element.children.every((child) => child instanceof compiler.TmplAstText);
  const content = isPlainText ? root.element.children.map((child) => child.value).join('').trim() : '';
  return { entryId: root.entryId, values, skipped, content };
}

module.exports = { seedSample, rootComponentOf };

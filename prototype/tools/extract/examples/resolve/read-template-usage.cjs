/*
 * Reads one example template with Angular's parser and finds what it uses:
 * library components, directives and pipes, and the Angular built-ins. It reports, with the md line:
 *   - template parse errors;
 *   - an element that no selector matches and that is not a known HTML element;
 *   - a pipe that is not known;
 *   - a library class that the public API does not export;
 *   - a static attribute on a boolean input that does not accept a string (no `booleanAttribute`).
 * `let-x` variables, `#refs` and control flow need no import, so they are only walked through.
 */

/**
 * A static attribute such as `required` passes the string ''. A boolean input without
 * `transform: booleanAttribute` does not accept it under strictTemplates.
 */
function checkStaticBooleans(element, targets, inputsOf, found) {
  for (const target of targets.filter((item) => item.entryId)) {
    for (const attribute of element.attributes) {
      const input = inputsOf(target.entryId).find((item) => item.name === attribute.name);
      if (input && input.widget === 'switch' && !input.acceptsString) {
        found.problem(attribute.sourceSpan.start.line, `${attribute.name} is a boolean input of ${target.className} with no booleanAttribute: use [${attribute.name}]="true", or add \`transform: booleanAttribute\` to the input`);
      }
    }
  }
}

/** The visitor that walks a parsed template and records every use and problem on `found`. */
function createUsageVisitor(compiler, index, inputsOf) {
  const schema = new compiler.DomElementSchemaRegistry();

  return class UsageVisitor extends compiler.CombinedRecursiveAstVisitor {
    constructor(found) {
      super();
      this.found = found;
    }

    addMatches(node, label) {
      const targets = index.matchNode(node);
      targets.forEach((target) => this.found.use(target, node.sourceSpan.start.line, label));
      return targets;
    }

    visitElement(element) {
      const targets = this.addMatches(element, `<${element.name}>`);
      checkStaticBooleans(element, targets, inputsOf, this.found);
      if (!targets.length && !schema.hasElement(element.name, [])) {
        this.found.problem(element.sourceSpan.start.line, `<${element.name}> is not a known element: no library component or Angular built-in has this selector`);
      }
      super.visitElement(element);
    }

    visitTemplate(template) {
      this.addMatches(template, template.tagName === 'ng-template' ? '<ng-template>' : `*${(template.templateAttrs[0] || {}).name}`);
      super.visitTemplate(template);
    }

    visitPipe(ast, context) {
      const line = this.found.lineOf(ast.sourceSpan.start);
      const target = index.pipeNamed(ast.name);
      if (!target) this.found.problem(line, `pipe "${ast.name}" is not known: no library pipe or Angular built-in has this name`);
      else this.found.use(target, line, `| ${ast.name}`);
      return super.visitPipe(ast, context);
    }
  };
}

/** The collector that the visitor reports to: the used targets and the problems of one template. */
function makeFound(html, problems, firstLine, label) {
  const targets = new Map();
  const reported = new Set();
  const found = {
    use(target, line, where) {
      const key = `${target.from} ${target.name}`;
      if (!targets.has(key)) targets.set(key, { ...target, line: firstLine + line, where });
      if (target.source === 'library' && !target.isPublic && !reported.has(key)) {
        reported.add(key);
        found.problem(line, `${target.className} (${where}) is not exported from ${target.from}`);
      }
    },
    problem(line, message) { problems.push({ level: 'error', file: label, line: firstLine + line, message }); },
    /** Expression spans are offsets in the template text. */
    lineOf: (offset) => html.slice(0, offset).split('\n').length - 1,
  };
  return { found, targets };
}

/**
 * @param index     the selector index (selector-index.cjs)
 * @param inputsOf  (entryId) => the inputs of that library entry; optional
 */
function createTemplateReader(compiler, index, inputsOf = () => []) {
  const UsageVisitor = createUsageVisitor(compiler, index, inputsOf);

  /**
   * @param html       the template text
   * @param label      the md file to name in messages
   * @param firstLine  the md line of the first template line
   * Returns { nodes, targets: [...], problems }.
   */
  function readTemplate(html, label, firstLine) {
    const problems = [];
    const parsed = compiler.parseTemplate(html, `${label}#${firstLine}`, { preserveWhitespaces: false });
    (parsed.errors || []).forEach((error) => problems.push({ level: 'error', file: label, line: firstLine + error.span.start.line, message: error.msg }));
    const { found, targets } = makeFound(html, problems, firstLine, label);
    const visitor = new UsageVisitor(found);
    parsed.nodes.forEach((node) => node.visit(visitor));
    return { nodes: parsed.nodes, targets: [...targets.values()], problems };
  }

  return { readTemplate };
}

module.exports = { createTemplateReader };

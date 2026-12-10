/*
 * The escape hatch: ```ts example file="./x.example.ts"``` names a full standalone component file.
 * Its imports are its own, so nothing is resolved. Only its class name, selector and inline template
 * (or templateUrl) are read, to find the library components it uses.
 */
const fs = require('fs');
const path = require('path');

function readStringProperty(typescript, objectLiteral, key) {
  const property = objectLiteral.properties.find((item) => typescript.isPropertyAssignment(item) && item.name.getText() === key);
  const value = property && property.initializer;
  return value && typescript.isStringLiteralLike(value) ? { text: value.text, node: value } : null;
}

/** Returns { className, selector, template, templateLine } or { problem }. */
function readFileExample(typescript, filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const file = typescript.createSourceFile(filePath, text, typescript.ScriptTarget.Latest, true);
  for (const statement of file.statements) {
    if (!typescript.isClassDeclaration(statement) || !statement.name) continue;
    const decorator = (typescript.getDecorators(statement) || []).find((item) => typescript.isCallExpression(item.expression) && item.expression.expression.getText() === 'Component');
    const metadata = decorator && decorator.expression.arguments[0];
    if (!metadata || !typescript.isObjectLiteralExpression(metadata)) continue;
    const selector = readStringProperty(typescript, metadata, 'selector');
    const inline = readStringProperty(typescript, metadata, 'template');
    const url = readStringProperty(typescript, metadata, 'templateUrl');
    const templatePath = url && path.resolve(path.dirname(filePath), url.text);
    const template = inline ? inline.text : templatePath && fs.existsSync(templatePath) ? fs.readFileSync(templatePath, 'utf8') : '';
    const templateLine = inline ? file.getLineAndCharacterOfPosition(inline.node.getStart(file)).line + 1 : 1;
    return { className: statement.name.text, selector: selector && selector.text, template, templateLine };
  }
  return { problem: 'no @Component class in this file' };
}

module.exports = { readFileExample };

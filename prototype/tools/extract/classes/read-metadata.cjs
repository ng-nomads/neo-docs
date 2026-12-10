/*
 * Reads the `@Component` / `@Directive` metadata of a class: selector, template, metadata inputs and
 * outputs, host directives, and whether the class is a form control (ControlValueAccessor).
 */
const fs = require('fs');
const path = require('path');

function readTemplate(syntax, typescript, metadata, classFile, gaps, className) {
  const templateUrl = syntax.readString(syntax.readProperty(metadata, 'templateUrl'));
  if (templateUrl) {
    const templatePath = path.join(path.dirname(classFile), templateUrl);
    if (fs.existsSync(templatePath)) return fs.readFileSync(templatePath, 'utf8');
    gaps.push(`${className}: missing template ${templateUrl}`);
    return '';
  }
  const inline = syntax.readProperty(metadata, 'template');
  if (!inline) return '';
  return typescript.isStringLiteralLike(inline) ? inline.text : inline.getText();
}

/** `hostDirectives: [A, { directive: B, inputs: ['x: y'], outputs: ['z'] }]`. */
function readHostDirectives(syntax, typescript, metadata) {
  const list = syntax.readProperty(metadata, 'hostDirectives');
  if (!list || !typescript.isArrayLiteralExpression(list)) return [];
  return list.elements.map((element) => {
    if (!typescript.isObjectLiteralExpression(element)) return { directiveNode: element, inputs: [], outputs: [] };
    return {
      directiveNode: syntax.readProperty(element, 'directive'),
      inputs: syntax.readBindingList(syntax.readProperty(element, 'inputs')),
      outputs: syntax.readBindingList(syntax.readProperty(element, 'outputs')),
    };
  }).filter((host) => host.directiveNode);
}

function isFormControl(classNode, metadata) {
  const providers = metadata && metadata.properties.find((property) => property.name && property.name.getText() === 'providers');
  if (providers && /NG_VALUE_ACCESSOR/.test(providers.getText())) return true;
  return (classNode.heritageClauses || []).some((clause) => /\bControlValueAccessor\b/.test(clause.getText()));
}

/** Returns null for a class that is not a component or directive with a selector. */
function readMetadata(syntax, typescript, classNode, gaps) {
  const componentCall = syntax.findDecoratorCall(classNode, 'Component');
  const directiveCall = syntax.findDecoratorCall(classNode, 'Directive');
  const call = componentCall || directiveCall;
  if (!call) return null;
  const metadata = call.arguments[0];
  const className = classNode.name.text;
  return {
    kind: componentCall ? 'component' : 'directive',
    selector: syntax.readString(syntax.readProperty(metadata, 'selector')),
    template: readTemplate(syntax, typescript, metadata, classNode.getSourceFile().fileName, gaps, className),
    inputs: syntax.readBindingList(syntax.readProperty(metadata, 'inputs')),
    outputs: syntax.readBindingList(syntax.readProperty(metadata, 'outputs')),
    hostDirectives: readHostDirectives(syntax, typescript, metadata),
    isFormControl: isFormControl(classNode, metadata),
  };
}

module.exports = { readMetadata };

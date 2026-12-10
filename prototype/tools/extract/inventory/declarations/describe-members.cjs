/*
 * The member lists of the inventory records, kept short: interface members (name, type, optional),
 * enum members (name, value) and the public methods and properties of a class.
 * Type text comes from the source when it is written there, else from the type checker.
 */

const TYPE_TEXT_LIMIT = 160;

/** One line of text, at most `limit` characters. */
function shortText(text, limit = TYPE_TEXT_LIMIT) {
  const line = String(text).replace(/\s+/g, ' ').trim();
  return line.length > limit ? `${line.slice(0, limit - 1)}…` : line;
}

function memberName(member) {
  return member.name ? member.name.getText() : '';
}

/** True for `private`, `protected` and `#name` members: they are not part of the public surface. */
function isHidden(typescript, member) {
  if (member.name && typescript.isPrivateIdentifier(member.name)) return true;
  const flags = typescript.getCombinedModifierFlags(member);
  return !!(flags & (typescript.ModifierFlags.Private | typescript.ModifierFlags.Protected));
}

/** `(value: string): void`, from the checker (it also covers a member with no written types). */
function signatureText(tools, declaration) {
  const signature = tools.checker.getSignatureFromDeclaration(declaration);
  return shortText(signature ? tools.checker.signatureToString(signature) : declaration.getText());
}

/** The written type of a property, else the type the checker infers. */
function propertyType(tools, member) {
  if (member.type) return shortText(member.type.getText());
  return shortText(tools.checker.typeToString(tools.checker.getTypeAtLocation(member)));
}

/** `[{ name, type, optional }]` of an interface or a type literal. */
function readInterfaceMembers(tools, members) {
  const { typescript } = tools;
  return members.map((member) => {
    if (typescript.isIndexSignatureDeclaration(member)) return { name: '[index]', type: shortText(member.getText()), optional: false };
    const isMethod = typescript.isMethodSignature(member) || typescript.isCallSignatureDeclaration(member);
    return {
      name: memberName(member) || '()',
      type: isMethod ? signatureText(tools, member) : propertyType(tools, member),
      optional: !!member.questionToken,
    };
  });
}

/** `[{ name, value }]`; the value is the constant the compiler computes, else the written text. */
function readEnumMembers(tools, enumNode) {
  return enumNode.members.map((member) => {
    const constant = tools.checker.getConstantValue(member);
    const value = constant !== undefined ? constant : member.initializer ? shortText(member.initializer.getText()) : null;
    return { name: memberName(member), value };
  });
}

/** The public methods `[{ name, signature, isStatic? }]` and properties `[{ name, type }]` of a class. */
function readClassMembers(tools, classNode) {
  const { typescript } = tools;
  const methods = [];
  const properties = [];
  for (const member of classNode.members) {
    if (!member.name || isHidden(typescript, member)) continue;
    const isStatic = !!(typescript.getCombinedModifierFlags(member) & typescript.ModifierFlags.Static);
    if (typescript.isMethodDeclaration(member)) {
      if (methods.some((method) => method.name === memberName(member))) continue;
      methods.push({ name: memberName(member), signature: signatureText(tools, member), ...(isStatic ? { isStatic } : {}) });
    } else if (typescript.isPropertyDeclaration(member) || typescript.isGetAccessorDeclaration(member)) {
      if (memberName(member).startsWith('ɵ')) continue;
      properties.push({ name: memberName(member), type: propertyType(tools, member) });
    }
  }
  return { methods, properties };
}

module.exports = { readInterfaceMembers, readEnumMembers, readClassMembers, signatureText, shortText };

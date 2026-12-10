/* Content slots: the `<ng-content>` tags of a template. Commented-out tags do not count. */

function readSlots(templateHtml) {
  const slots = [];
  const withoutComments = templateHtml.replace(/<!--[\s\S]*?-->/g, '');
  for (const match of withoutComments.matchAll(/<ng-content\b([^>]*)>/g)) {
    const selectMatch = match[1].match(/select\s*=\s*"([^"]*)"|select\s*=\s*'([^']*)'/);
    const select = selectMatch ? selectMatch[1] ?? selectMatch[2] : null;
    if (slots.some((slot) => slot.select === select)) continue;
    slots.push({ select, name: select ? select.split(',')[0].trim() : 'default' });
  }
  return slots;
}

module.exports = { readSlots };

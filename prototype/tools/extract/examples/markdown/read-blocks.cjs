/*
 * Reads a markdown file into a flat list of blocks, with 1-based line numbers:
 *   { type: 'heading', level, text, line }
 *   { type: 'prose', text, line }
 *   { type: 'code', info, text, line }   (line = first line inside the fence)
 * A YAML front-matter block at the top is split off first. Only ATX headings (`#`) count.
 */
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;

/** `{ yamlText, yamlLine, startIndex }`: the front-matter text and the index of the first body line. */
function splitFrontMatter(lines) {
  if (lines[0] !== '---') return { yamlText: null, yamlLine: 0, startIndex: 0 };
  const end = lines.indexOf('---', 1);
  if (end < 0) return { yamlText: null, yamlLine: 0, startIndex: 0 };
  return { yamlText: lines.slice(1, end).join('\n'), yamlLine: 2, startIndex: end + 1 };
}

/** Reads one fenced block that opens at `index`. Returns the block and the index after the fence. */
function readFence(lines, index, open) {
  const marker = open[1];
  const closer = new RegExp(`^ {0,3}${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`);
  const body = [];
  let cursor = index + 1;
  while (cursor < lines.length && !closer.test(lines[cursor])) body.push(lines[cursor++]);
  const block = { type: 'code', info: open[2].trim(), text: body.join('\n'), line: index + 2, closed: cursor < lines.length };
  return { block, next: cursor + 1 };
}

function readBlocks(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const front = splitFrontMatter(lines);
  const blocks = [];
  let prose = null;
  const endProse = () => { if (prose) blocks.push({ ...prose, text: prose.text.trim() }); prose = null; };
  let index = front.startIndex;
  while (index < lines.length) {
    const line = lines[index];
    const open = FENCE_OPEN.exec(line);
    const heading = !open && HEADING.exec(line);
    if (open) {
      endProse();
      const { block, next } = readFence(lines, index, open);
      blocks.push(block);
      index = next;
      continue;
    }
    if (heading) {
      endProse();
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2], line: index + 1 });
    } else if (line.trim()) {
      if (!prose) prose = { type: 'prose', text: '', line: index + 1 };
      prose.text += `${line}\n`;
    } else if (prose) {
      prose.text += '\n';
    }
    index += 1;
  }
  endProse();
  return { blocks, yamlText: front.yamlText, yamlLine: front.yamlLine };
}

/** `ts example file="./x.ts" delay=600` -> { lang: 'ts', flags: ['example'], attrs: { file, delay } }. */
function parseFenceInfo(fenceText) {
  const [lang = '', ...rest] = fenceText.match(/[\w-]+=(?:"[^"]*"|\S+)|\S+/g) || [];
  const flags = [];
  const attrs = {};
  rest.forEach((part) => {
    const pair = /^([\w-]+)=(?:"([^"]*)"|(\S+))$/.exec(part);
    if (pair) attrs[pair[1]] = pair[2] !== undefined ? pair[2] : pair[3];
    else flags.push(part);
  });
  return { lang: lang.toLowerCase(), flags, attrs };
}

module.exports = { readBlocks, parseFenceInfo, splitFrontMatter };

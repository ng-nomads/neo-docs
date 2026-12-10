/**
 * The override part of the groups check. The library is read-only, so it adds a `@docsGroup` tag to
 * one component in the scratch copy (the one of the quality check), starts its own dev server and
 * looks at the header menu. Nothing in the real library changes.
 */
const fs = require('fs');
const path = require('path');
const { makeScratch } = require('../quality/quality-scratch.cjs');
const { startQualityServer } = require('../quality/quality-server.cjs');

const TAG_PATH = 'Tagged/Override';

/** Puts a JSDoc block with the tag before the first decorator of the class file. */
function addTag(sourceDir, entry) {
  const file = path.join(sourceDir, entry.path);
  const source = fs.readFileSync(file, 'utf8');
  const decorator = source.search(/^@(Component|Directive)\(/m);
  if (decorator < 0) throw new Error(`no decorator in ${entry.path}`);
  fs.writeFileSync(file, `${source.slice(0, decorator)}/** @docsGroup ${TAG_PATH} */\n${source.slice(decorator)}`);
}

/**
 * Makes the scratch copy with the tag, with `groups.tag` = tagName, and starts the server.
 * Returns { scratch, server, library } when the scratch data is ready.
 */
async function startTaggedServer({ entry, port, tagName = 'docsGroup', order = [] }) {
  const scratch = makeScratch();
  addTag(scratch.sourceDir, entry);
  if (tagName !== 'docsGroup') {
    const file = path.join(scratch.sourceDir, entry.path);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('@docsGroup', `@${tagName}`));
  }
  scratch.writeConfig(undefined, { groups: { tag: tagName, fromStories: true, order } });
  const server = startQualityServer({ configFile: scratch.configFile, siteRoot: scratch.siteRoot, port });
  await server.waitForLine(/neo-docs dev: http/, 0, 120000);
  const dataFile = path.join(scratch.siteRoot, 'data/library.json');
  const deadline = Date.now() + 240000;
  while (!fs.existsSync(dataFile) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 500));
  return { scratch, server, dataFile };
}

module.exports = { startTaggedServer, TAG_PATH };

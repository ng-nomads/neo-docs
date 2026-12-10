// @ts-check
// Writes the package.json version into the files that repeat it.
// `npm version <v>` runs this through the "version" script, before it commits and tags.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const { name, version } = require(path.join(ROOT, 'package.json'));

/** Files that name the package with a version, as `<name>@<version>`. */
const FILES = ['prototype/js/core/site-config.js'];

const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const pattern = new RegExp(`${escaped}@\\d+\\.\\d+\\.\\d+[\\w.-]*`, 'g');

for (const file of FILES) {
  const full = path.join(ROOT, file);
  const text = fs.readFileSync(full, 'utf8');
  if (!pattern.test(text)) throw new Error(`${file}: no "${name}@<version>" found`);
  fs.writeFileSync(full, text.replace(pattern, `${name}@${version}`));
  console.log(`${file}: ${name}@${version}`);
}

module.exports = { FILES };

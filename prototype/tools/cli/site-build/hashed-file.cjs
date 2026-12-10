/**
 * Content-hashed file names for the static build: `app.js` -> `app.3f9a0c1b2d.js`. A host can keep
 * such a file in its cache for a year, because new content always gets a new name.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const hashOf = (content) => crypto.createHash('sha256').update(content).digest('hex').slice(0, 10);

/** Writes `content` as `<folder>/<base>.<hash><extension>`. Returns the path relative to `root`. */
function writeHashed(root, folder, name, content) {
  const extension = path.extname(name);
  const file = path.join(root, folder, `${path.basename(name, extension)}.${hashOf(content)}${extension}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return path.relative(root, file).split(path.sep).join('/');
}

module.exports = { writeHashed, hashOf };

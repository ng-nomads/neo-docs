/**
 * Waits until the Angular watch build has written its files. Angular prints "generation complete"
 * (and even "Output location") BEFORE it writes them; on a first build the folder does not exist yet.
 * Ready = index.html and its scripts exist, a file is newer than the build start (or SAME_OUTPUT_MS
 * passed: a build with the same output writes nothing), and the files did not change for two polls.
 */
const fs = require('fs');
const path = require('path');

const POLL_MS = 50;
const SAME_OUTPUT_MS = 1500;
const GIVE_UP_MS = 20000;

const statOf = (file) => { try { return fs.statSync(file); } catch { return null; } };

function outputFiles(dir) {
  const index = path.join(dir, 'index.html');
  if (!statOf(index)) return null;
  const scripts = [...fs.readFileSync(index, 'utf8').matchAll(/<script src="([^"]+)"/g)].map((match) => path.join(dir, match[1]));
  const files = [index, ...scripts, ...fs.readdirSync(dir).filter((name) => name.endsWith('.css')).map((name) => path.join(dir, name))];
  return files.every((file) => statOf(file)) ? files : null;
}

/** Resolves when the output in `dir` is complete. `since` = the time the build started (ms). */
function waitForOutput(dir, since) {
  const started = Date.now();
  let last = '';
  let stablePolls = 0;
  return new Promise((resolve, reject) => {
    const poll = () => {
      const files = outputFiles(dir);
      const stats = files ? files.map(statOf) : [];
      const signature = files ? stats.map((stat, at) => `${files[at]}:${stat.size}:${stat.mtimeMs}`).join('|') : '';
      stablePolls = signature && signature === last ? stablePolls + 1 : 0;
      last = signature;
      const isNew = stats.some((stat) => stat.mtimeMs >= since) || Date.now() - started > SAME_OUTPUT_MS;
      if (files && isNew && stablePolls >= 2) { resolve(); return; }
      if (Date.now() - started > GIVE_UP_MS) { reject(new Error(`The preview build wrote no complete output in ${dir}.`)); return; }
      setTimeout(poll, POLL_MS);
    };
    poll();
  });
}

module.exports = { waitForOutput };

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { findMachineFolders } = require('./machine-folders.cjs');
const { stripPaths, pathRoots } = require('../../../../preview/tools/strip-paths.cjs');

const root = path.join(os.homedir(), 'work', 'my-workspace');

const library = '/opt/private-project/ui-core';
const rules = () => pathRoots({ libraryRoots: [library], previewRoots: [path.join(root, 'preview')], otherRoots: [root] });

test('stripPaths makes a library file relative to its library root, also outside home (/opt/...)', () => {
  const text = `/* angular:styles/component:scss;abc123;${library}/src/lib/button/button.component.ts */`;
  assert.strictEqual(stripPaths(text, rules()), '/* angular:styles/component:scss;abc123;<library>/src/lib/button/button.component.ts */');
});

test('stripPaths marks the preview app and keeps only the file name of any other path', () => {
  const text = `"${root}/preview/src/app/a.ts" "${root}/docs/x/guide.md" "${os.homedir()}/secret-project/b.ts" "${os.tmpdir()}/run/c.ts"`;
  const clean = stripPaths(text, rules());
  assert.strictEqual(clean, '"<preview>/src/app/a.ts" "<path>/guide.md" "<path>/b.ts" "<path>/c.ts"');
  assert.ok(!clean.includes('secret-project') && !clean.includes(os.homedir()));
});

test('stripPaths resolves a relative ../ source comment from the preview folder', () => {
  const text = '/* ../../ui-core/src/lib/a.component.scss */ /* ../../../elsewhere/b.scss */';
  const ruleSet = pathRoots({ libraryRoots: [library], previewRoots: ['/opt/private-project/x/preview'], otherRoots: [root] });
  assert.strictEqual(stripPaths(text, ruleSet), '/* <library>/src/lib/a.component.scss */ /* <path>/b.scss */');
});

test('stripPaths changes nothing in text without a machine path', () => {
  assert.strictEqual(stripPaths('a { color: red } /src/app/x.ts', rules()), 'a { color: red } /src/app/x.ts');
});

test('the guard names the file that holds the home folder, the workspace root or the tmp folder', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-guard-'));
  fs.mkdirSync(path.join(out, 'preview'));
  fs.writeFileSync(path.join(out, 'preview/index.html'), `<style>/* ${os.homedir()}/x */</style>`);
  fs.writeFileSync(path.join(out, 'clean.js'), 'const a = "/src/app";');
  const leaks = findMachineFolders(out, [root, library]);
  fs.rmSync(out, { recursive: true });
  assert.ok(leaks.some((line) => line.startsWith('preview/index.html: ') && line.includes(os.homedir())));
  assert.ok(!leaks.some((line) => line.startsWith('clean.js')));
});

test('the guard fails on a library root outside home and tmp', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-guard-'));
  fs.writeFileSync(path.join(out, 'a.js'), `x "${library}/src/a.ts"`);
  const leaks = findMachineFolders(out, [library]);
  fs.rmSync(out, { recursive: true });
  assert.deepStrictEqual(leaks, [`a.js: ${library}`]);
});

test('the guard passes a stripped text', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-guard-'));
  fs.writeFileSync(path.join(out, 'a.js'), stripPaths(`x "${root}/src/a.ts" "${os.homedir()}/b" "${library}/c.ts"`, rules()));
  const leaks = findMachineFolders(out, [root, library]);
  fs.rmSync(out, { recursive: true });
  assert.deepStrictEqual(leaks, []);
});

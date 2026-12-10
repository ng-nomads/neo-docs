/**
 * Reads a JUnit XML report (Vitest `junit` reporter, and most other runners) into the same shape
 * as vitest-results.cjs: { specs: { [relativeSpec]: { tests } }, coverage: null }.
 * The spec file is the `testsuite` name (Vitest writes the file path there). A small reader with
 * regular expressions: JUnit files are flat and machine-written. No XML library.
 */
const { relativeToLibrary } = require('../run/library-paths.cjs');

const SUITE = /<testsuite\b([^>]*)>([\s\S]*?)<\/testsuite>/g;
const CASE = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
const PLACE = /((?:\/|\b)[\w./@-]+\.(?:ts|js|mjs|cjs)):(\d+):\d+/;

const ENTITIES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' };
const decode = (text) => text.replace(/&(lt|gt|quot|apos|amp);/g, (entity) => ENTITIES[entity]);

function attributeOf(attributes, name) {
  const match = attributes.match(new RegExp(`\\b${name}="([^"]*)"`));
  return match ? decode(match[1]) : '';
}

function readFailure(body, paths) {
  const failure = body.match(/<(failure|error)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/);
  const text = decode(`${attributeOf(failure[2], 'message')}\n${failure[3] || ''}`);
  const place = text.match(PLACE);
  const message = text.split('\n').filter((line) => line.trim() && !/^\s*(at |❯ )/.test(line)).slice(0, 4).join('\n').trim().slice(0, 600);
  return { message, file: place ? relativeToLibrary(place[1], paths) : null, line: place ? Number(place[2]) : null };
}

function readCase(attributes, body = '', paths) {
  const test = { name: attributeOf(attributes, 'name'), status: 'passed', durationMs: Math.round(Number(attributeOf(attributes, 'time') || 0) * 1000) };
  if (/<(failure|error)\b/.test(body)) {
    test.status = 'failed';
    test.failure = readFailure(body, paths);
  } else if (/<skipped\b/.test(body)) {
    test.status = 'skipped';
  }
  return test;
}

/** @param xml the report text; @param paths { libraryRoot, anchor } */
function readJunitReport(xml, paths) {
  const specs = {};
  for (const [, attributes, body] of xml.matchAll(SUITE)) {
    const spec = relativeToLibrary(attributeOf(attributes, 'name'), paths);
    const tests = [...body.matchAll(CASE)].map(([, caseAttributes, caseBody]) => readCase(caseAttributes, caseBody, paths));
    specs[spec] = { tests: [...(specs[spec]?.tests || []), ...tests] };
  }
  return { specs, coverage: null };
}

module.exports = { readJunitReport };

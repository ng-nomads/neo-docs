#!/usr/bin/env node
/**
 * Opens the component page of every library entry in the shell (#/<id>/overview), so the live
 * preview gets the same input values and content as for a reader, and records what it shows:
 * ok (rendered, no errors), warn (rendered, with errors), empty (no errors, nothing visible) or
 * error (error card). It waits until the status stops changing (the render helps and the shell
 * samples can render again). Also records how much the stage shows (visible text, visible leaf
 * elements) and if the card has the friendly format. Writes out/sweep.json and prints the totals,
 * per category, and the top causes.
 * Usage: node prototype/tools/checks/live-checks/sweep/sweep-entries.cjs [--only=<category>]
 */
const fs = require('fs');
const path = require('path');
const { chromium, BASE, OUT, LIBRARY } = require('../live-browser.cjs');

const PARALLEL = 4;
const STABLE_MS = 900;
const MAX_WAIT_MS = 9000;

function readFrame(frame) {
  return frame.evaluate(() => {
    const stage = document.querySelector('.neo-stage');
    const isShown = stage && !stage.hidden;
    const leaves = isShown ? [...stage.querySelectorAll('*')].filter((element) => !element.children.length && element.getBoundingClientRect().width > 0) : [];
    return {
      status: document.body.dataset.status || 'none',
      code: document.querySelector('.neo-card-message')?.textContent.trim() || '',
      title: document.querySelector('.neo-card-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
      notes: [...document.querySelectorAll('.neo-card-note')].map((note) => note.textContent.trim()),
      isFriendly: !document.querySelector('.neo-card') || !!document.querySelector('.neo-card[data-friendly] .neo-card-reason'),
      textLength: isShown ? stage.innerText.replace(/\s+/g, ' ').trim().length : 0,
      leaves: leaves.length,
    };
  });
}

/** The live frame of the stage, read until its status is the same for STABLE_MS. */
async function readStable(page) {
  const started = Date.now();
  let last = null;
  let since = Date.now();
  while (Date.now() - started < MAX_WAIT_MS) {
    const frame = page.frames().find((candidate) => candidate.url().includes('preview/index.html') && candidate.url().includes('entry='));
    const seen = frame ? await readFrame(frame).catch(() => null) : null;
    const key = seen ? `${seen.status}|${seen.title}|${seen.leaves}` : 'none';
    if (key !== last) { last = key; since = Date.now(); }
    else if (seen && Date.now() - since >= STABLE_MS) return seen;
    await page.waitForTimeout(150);
  }
  return { status: 'none', code: 'no stable preview frame', title: '', notes: [], isFriendly: true, textLength: 0, leaves: 0 };
}

async function sweepOne(page, entry) {
  const pageErrors = [];
  const onError = (error) => pageErrors.push(error.message.split('\n')[0]);
  page.on('pageerror', onError);
  await page.goto(`${BASE}?sweep=${entry.id}#/${entry.id}/overview`);
  await page.waitForSelector('.stage[data-live-status]', { timeout: 12000 }).catch(() => {});
  const seen = await readStable(page);
  page.off('pageerror', onError);
  return { id: entry.id, className: entry.className, kind: entry.kind, category: entry.category, ...seen, pageErrors };
}

/** Sweeps the entries (all, or one category) and returns the results, sorted by id. */
async function sweepEntries({ category = null } = {}) {
  const browser = await chromium.launch();
  const pages = await Promise.all(Array.from({ length: PARALLEL }, () => browser.newPage({ viewport: { width: 1440, height: 900 } })));
  const queue = LIBRARY.entries.filter((entry) => !category || entry.category === category);
  const results = [];
  await Promise.all(pages.map(async (page) => {
    while (queue.length) results.push(await sweepOne(page, queue.shift()));
  }));
  await browser.close();
  return results.sort((a, b) => a.id.localeCompare(b.id));
}

const countOf = (results, status) => results.filter((result) => result.status === status).length;
const lineOf = (results) => `entries: ${results.length}  ok: ${countOf(results, 'ok')}  warn: ${countOf(results, 'warn')}  empty: ${countOf(results, 'empty')}  error: ${countOf(results, 'error')}  none: ${countOf(results, 'none')}`;

function printReport(results) {
  console.log(lineOf(results));
  [...new Set(results.map((result) => result.category))].sort().forEach((category) => {
    console.log(`  ${category}: ${lineOf(results.filter((result) => result.category === category)).replace('entries: ', '')}`);
  });
  results.filter((result) => result.status !== 'ok').forEach((result) => console.log(`  ${result.status.padEnd(6)} ${result.id}  ${result.title}`));
}

module.exports = { sweepEntries, printReport, countOf };

if (require.main === module) {
  const only = (process.argv.find((arg) => arg.startsWith('--only=')) || '').slice(7) || null;
  sweepEntries({ category: only }).then((results) => {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, only ? `sweep-${only}.json` : 'sweep.json'), JSON.stringify(results, null, 1));
    printReport(results);
  });
}

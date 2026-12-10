const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { readDashboardOption, dashboardHeadHtml, withDashboardOption, DASHBOARD_OFF_META } = require('./dashboard-option.cjs');

const INDEX = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');

test('no value turns the dashboard on; a boolean is kept', () => {
  assert.equal(readDashboardOption(undefined), true);
  assert.equal(readDashboardOption(true), true);
  assert.equal(readDashboardOption(false), false);
});

test('a value that is not a boolean stops with one sentence that names the key', () => {
  for (const value of ['false', 0, null, {}, []]) {
    assert.throws(() => readDashboardOption(value), { message: 'site.dashboard must be true or false.' });
  }
});

test('the head gets the meta tag only when the dashboard is off', () => {
  assert.equal(dashboardHeadHtml(true), '');
  assert.ok(dashboardHeadHtml(false).includes(DASHBOARD_OFF_META));
});

test('on: the built page does not change', () => {
  assert.equal(withDashboardOption(INDEX, true), INDEX);
});

test('off: the built page has the meta tag and no Dashboard link in the header', () => {
  const html = withDashboardOption(INDEX, false);
  assert.ok(INDEX.includes('id="dashboardLink"'), 'the source page has the link');
  assert.ok(!html.includes('id="dashboardLink"'));
  assert.ok(html.includes(`${DASHBOARD_OFF_META}\n</head>`));
  assert.ok(html.includes('id="navOpen"'), 'the Components menu stays');
});

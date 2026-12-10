/**
 * Helpers for the tests that read the private trial config (trial/neo-docs.config.json, git-ignored).
 * A clean clone has no trial/ folder: those tests skip with a reason. Use at the top of a test file:
 *   if (skipWithoutTrial(test)) return;
 */
const fs = require('fs');
const path = require('path');

const TRIAL_CONFIG = path.join(__dirname, '../../../trial/neo-docs.config.json');
const SKIP_REASON = 'needs trial/neo-docs.config.json';

const hasTrial = () => fs.existsSync(TRIAL_CONFIG);

/** The resolved trial config (see preview/tools/read-config.cjs), or null when there is no trial. */
function readTrial() {
  if (!hasTrial()) return null;
  return require('../../../preview/tools/read-config.cjs').readConfig();
}

/** Registers one skipped test and returns true when there is no trial. The caller then returns. */
function skipWithoutTrial(test) {
  if (hasTrial()) return false;
  test(SKIP_REASON, { skip: SKIP_REASON }, () => {});
  return true;
}

module.exports = { SKIP_REASON, hasTrial, readTrial, skipWithoutTrial };

/**
 * Reads the optional `quality` block of the config (PLAN.md section 4.y). Everything is off by default.
 *
 *   "quality": {
 *     "lint":    { "enabled": true, "command": ["npx", "eslint", "-f", "json", "-o", "{output}", "{files}"] },
 *     "tests":   { "enabled": true, "coverage": true, "command": ["npx", "vitest", "run", "--reporter=json", "--outputFile={output}", "{specs}"] },
 *     "format":  { "onSave": false },
 *     "reports": { "lint": "reports/eslint.json", "tests": "reports/vitest.json", "coverage": "coverage/coverage-final.json" }
 *   }
 *
 * `command` is optional: without it, the runners come from angular.json and package.json.
 * In a command, {output} is the report file that neo-docs reads, {files} the files to lint and
 * {specs} the spec files to run. A tests command without {specs} has no delta: every run is a full run.
 * A wrong value stops with one clear line that names the option.
 */
const KNOWN = {
  quality: ['lint', 'tests', 'format', 'reports'],
  'quality.lint': ['enabled', 'command'],
  'quality.tests': ['enabled', 'coverage', 'command'],
  'quality.format': ['onSave'],
  'quality.reports': ['lint', 'tests', 'coverage'],
};

function fail(message) {
  throw new Error(`Config error: ${message}`);
}

/** Checks that `value` is a plain object with only known keys. Keys that start with $ are comments. */
function checkBlock(name, value) {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${name} must be an object.`);
  Object.keys(value).filter((key) => !key.startsWith('$')).forEach((key) => {
    if (!KNOWN[name].includes(key)) fail(`${name}.${key} is not a known option. Known options: ${KNOWN[name].join(', ')}.`);
  });
  return value;
}

function checkSwitch(name, value) {
  if (value === undefined) return false;
  if (typeof value !== 'boolean') fail(`${name} must be true or false.`);
  return value;
}

/** A command is a list of strings: the program, then its arguments. */
function checkCommand(name, value, needed) {
  if (value === undefined) return null;
  if (!Array.isArray(value) || !value.length || value.some((part) => typeof part !== 'string' || !part)) {
    fail(`${name} must be a list of strings, for example ["npx", "eslint", "{files}"].`);
  }
  needed.forEach((placeholder) => {
    if (!value.some((part) => part.includes(placeholder))) fail(`${name} must contain ${placeholder}.`);
  });
  return value;
}

function checkReport(name, value, resolve) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !value) fail(`${name} must be a file path.`);
  return resolve(value);
}

/**
 * @param raw the `quality` value of the config file (may be undefined)
 * @param resolve changes a config path to an absolute path
 * @returns {{ isOn, lint, tests, format, reports }}
 */
function readQualityConfig(raw, resolve) {
  const quality = checkBlock('quality', raw);
  const lint = checkBlock('quality.lint', quality.lint);
  const tests = checkBlock('quality.tests', quality.tests);
  const format = checkBlock('quality.format', quality.format);
  const reports = checkBlock('quality.reports', quality.reports);
  const result = {
    lint: { isEnabled: checkSwitch('quality.lint.enabled', lint.enabled), command: checkCommand('quality.lint.command', lint.command, ['{files}', '{output}']) },
    tests: {
      isEnabled: checkSwitch('quality.tests.enabled', tests.enabled),
      hasCoverage: checkSwitch('quality.tests.coverage', tests.coverage),
      command: checkCommand('quality.tests.command', tests.command, ['{output}']),
    },
    format: { isOnSave: checkSwitch('quality.format.onSave', format.onSave) },
    reports: {
      lint: checkReport('quality.reports.lint', reports.lint, resolve),
      tests: checkReport('quality.reports.tests', reports.tests, resolve),
      coverage: checkReport('quality.reports.coverage', reports.coverage, resolve),
    },
  };
  if (result.tests.hasCoverage && !result.tests.isEnabled) fail('quality.tests.coverage needs quality.tests.enabled: true.');
  const hasReports = Object.values(result.reports).some(Boolean);
  result.isOn = result.lint.isEnabled || result.tests.isEnabled || hasReports;
  return result;
}

module.exports = { readQualityConfig };

/**
 * Runs a runner command of the library (a `command` from the config, or `ng test`).
 * Placeholders: a part that is exactly "{files}" or "{specs}" becomes the list of paths (one
 * argument each); "{output}" anywhere in a part becomes the report file.
 * The command runs in the library root, with no shell, so a path with spaces stays one argument.
 */
const { spawn } = require('child_process');

const LIST_PLACEHOLDERS = ['{files}', '{specs}'];
const LOG_TAIL = 4000;

/** @returns {string[]} the command with the placeholders filled in */
function expandCommand(command, { files = [], output = '' }) {
  return command.flatMap((part) => {
    if (LIST_PLACEHOLDERS.includes(part)) return files;
    return [part.split('{output}').join(output)];
  });
}

/**
 * Starts the command. Resolves with { code, log, ms } when it ends; `log` is the last part of
 * stdout and stderr together (for an error line). It never rejects for a non-zero exit code:
 * a test runner exits with 1 when a test fails, and its report is still good.
 */
function runCommand(parts, { cwd, env = {} }) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(parts[0], parts.slice(1), { cwd, env: { ...process.env, FORCE_COLOR: '0', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    const keep = (chunk) => { log = (log + chunk).slice(-LOG_TAIL); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, log, ms: Date.now() - started }));
  });
}

module.exports = { expandCommand, runCommand };

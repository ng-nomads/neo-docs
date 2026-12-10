/**
 * Formats the text of one file: the library's Prettier first, then `eslint --fix` (the library's
 * ESLint with its own flat config). It only computes the new text; the caller writes it, so the
 * write guard (write-guard.cjs) knows the hash of the write. It runs in the lint worker, where
 * the working folder is the library root, as the library's own tools expect.
 */

/**
 * @param tools { prettier, fixer } the library's Prettier module and an ESLint with fix: true
 * @param file absolute path; @param text the current text
 * @returns {Promise<{ text: string, steps: string[] }>} the new text and the steps that ran
 */
async function formatText(tools, file, text) {
  const steps = [];
  let next = text;
  if (tools.prettier) {
    const fileStatus = await tools.prettier.getFileInfo(file, { ignorePath: '.prettierignore' });
    if (!fileStatus.ignored && fileStatus.inferredParser) {
      const options = (await tools.prettier.resolveConfig(file)) || {};
      next = await tools.prettier.format(next, { ...options, filepath: file });
      steps.push('prettier');
    }
  }
  if (tools.fixer && !(await tools.fixer.isPathIgnored(file))) {
    const [result] = await tools.fixer.lintText(next, { filePath: file });
    if (result && typeof result.output === 'string') next = result.output;
    steps.push('eslint --fix');
  }
  return { text: next, steps };
}

module.exports = { formatText };

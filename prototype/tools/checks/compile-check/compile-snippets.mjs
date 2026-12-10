/*
 * Compiles the snippet project with the Angular compiler API of the library repo and prints every
 * error as JSON. Unlike the `ngc` command, it also runs the template type-check when TypeScript
 * errors exist, so one run shows both kinds.
 *
 * Usage: node compile-snippets.mjs <compilerCliFolder> <tsconfigPath>
 */
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const [compilerCliFolder, tsconfigPath] = process.argv.slice(2);
const compilerCli = await import(pathToFileURL(path.join(compilerCliFolder, 'bundles/index.js')).href);

/** Every diagnostic stage, without stopping at the first stage that has errors. */
function gatherAllDiagnostics(program) {
  return [
    ...program.getTsOptionDiagnostics(),
    ...program.getNgOptionDiagnostics(),
    ...program.getTsSyntacticDiagnostics(),
    ...program.getTsSemanticDiagnostics(),
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ];
}

function flattenMessage(messageText) {
  if (typeof messageText === 'string') return messageText;
  return [messageText.messageText, ...(messageText.next || []).map(flattenMessage)].join(' ');
}

const config = compilerCli.readConfiguration(tsconfigPath);
const { diagnostics } = compilerCli.performCompilation({
  rootNames: config.rootNames,
  options: config.options,
  gatherDiagnostics: gatherAllDiagnostics,
});
const errors = diagnostics
  .filter((diagnostic) => diagnostic.category === 1)
  .map((diagnostic) => ({
    file: diagnostic.file ? diagnostic.file.fileName : '',
    line: diagnostic.file && diagnostic.start !== undefined ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1 : 0,
    code: `${diagnostic.source === 'angular' || String(diagnostic.code).startsWith('-99') ? 'NG' : 'TS'}${String(diagnostic.code).replace(/^-99/, '')}`,
    message: flattenMessage(diagnostic.messageText),
  }));
process.stdout.write(JSON.stringify(errors));

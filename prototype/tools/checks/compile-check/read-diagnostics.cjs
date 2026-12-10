/* Sorts compiler errors into errors per snippet file and errors in library files. */

function readDiagnostics(errors) {
  const bySnippet = new Map();
  const outsideSnippets = [];
  for (const error of errors) {
    const snippetMatch = error.file.match(/snippets\/([^/]+)\.ts$/);
    if (!snippetMatch) {
      outsideSnippets.push(`${error.file}: ${error.code} ${error.message}`);
      continue;
    }
    if (!bySnippet.has(snippetMatch[1])) bySnippet.set(snippetMatch[1], []);
    bySnippet.get(snippetMatch[1]).push(`${error.code} ${error.message}`);
  }
  return { bySnippet, outsideSnippets };
}

module.exports = { readDiagnostics };

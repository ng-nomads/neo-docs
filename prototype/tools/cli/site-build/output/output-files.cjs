/**
 * The files and the folder of a site build output: the `_headers` text, the build mark, the reset
 * of the output folder and the hashed preview styles.
 */
const fs = require('fs');
const path = require('path');
const { writeHashed } = require('../hashed-file.cjs');

const BUILD_MARK = '.neo-docs-build';
const HEADERS = `# Cache and CORS rules for hosts that read _headers (Netlify, Cloudflare Pages).
# Hashed files never change. preview/ needs CORS for the sandboxed preview (PLAN.md 5.1).
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/preview/fonts/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *
/preview/*
  Access-Control-Allow-Origin: *
/llms/*
  Content-Type: text/plain; charset=utf-8
/index.html
  Cache-Control: no-cache
`;

/** Empties the output folder, but only a folder that a build made (or a new or empty one). */
function resetOutput(outDir) {
  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length && !fs.existsSync(path.join(outDir, BUILD_MARK))) {
    throw new Error(`${outDir} is not a neo-docs build folder. Pick a new or empty folder.`);
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, BUILD_MARK), 'Made by neo-docs build. The next build empties this folder.\n');
}

/** preview/styles.css -> preview/styles.<hash>.css, and the preview page links the new name. */
function hashPreviewStyles(outDir) {
  const preview = path.join(outDir, 'preview');
  const indexFile = path.join(preview, 'index.html');
  let html = fs.readFileSync(indexFile, 'utf8');
  for (const name of fs.readdirSync(preview).filter((file) => file.endsWith('.css'))) {
    const hashed = writeHashed(preview, '.', name, fs.readFileSync(path.join(preview, name)));
    fs.rmSync(path.join(preview, name));
    html = html.split(`href="${name}"`).join(`href="${hashed}"`);
  }
  fs.writeFileSync(indexFile, html);
}

module.exports = { BUILD_MARK, HEADERS, resetOutput, hashPreviewStyles };

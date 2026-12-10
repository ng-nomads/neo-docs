/**
 * `POST /__neo-docs/layout` of `neo-docs dev`: the layout editor saves the note offsets and wire
 * settings of one component here.
 * Body: { "id": "<component id>", "notes": { "<note key>": { "dx": n, "dy": n, "wire"?: {...} } } }.
 * A note with no offset and no wire is dropped; empty notes remove the component from the file.
 * - Accepts only a local Host (site-server.cjs) and a local Origin on the same port, and only JSON.
 * - Checks the size (16 KB) and the shape (layout-file.cjs), merges the component into the file,
 *   and writes it atomically (a temporary file, then a rename).
 * - Then `onSaved(file)` starts the layout data step, and the shells get an `update` event.
 */
const { COMPONENT_ID, isEmptyNote, notesError, readLayout, writeLayout } = require('../../../../../preview/tools/generate/layout-file.cjs');

const MAX_BODY = 16 * 1024;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

function sendJson(response, status, body) {
  const text = JSON.stringify(body);
  const close = status === 413 ? { Connection: 'close' } : {};
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(text), ...close });
  response.end(text);
}

/** True when the request comes from a page of this dev server (same local origin, same port). */
function isLocalOrigin(request) {
  const origin = request.headers.origin || '';
  const match = origin.match(LOCAL_ORIGIN);
  if (!match) return false;
  const hostPort = (request.headers.host || '').match(/:(\d+)$/);
  return (match[2] || ':80') === (hostPort ? `:${hostPort[1]}` : ':80');
}

/** Reads the body up to MAX_BODY bytes. Rejects with a status when it is too large. */
function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY) { chunks.push(chunk); return; }
      request.removeAllListeners('data');
      request.resume();
      reject(Object.assign(new Error(`The body is larger than ${MAX_BODY} bytes.`), { status: 413 }));
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

/** The checked save request, or an error text. */
function parseSave(text) {
  let body;
  try { body = JSON.parse(text); } catch { return { error: 'The body is not valid JSON.' }; }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'The body must be { "id", "notes" }.' };
  if (typeof body.id !== 'string' || !COMPONENT_ID.test(body.id)) return { error: 'The component id is not valid.' };
  const error = notesError(body.notes);
  return error ? { error: `notes: ${error}.` } : { id: body.id, notes: body.notes };
}

/** Puts the notes of one component into the file. Returns the notes as written. */
function saveComponent(file, id, notes) {
  const layout = readLayout(file);
  const kept = Object.fromEntries(Object.entries(notes).filter(([, note]) => !isEmptyNote(note)));
  if (Object.keys(kept).length) layout[id] = kept; else delete layout[id];
  writeLayout(file, layout);
  return kept;
}

/**
 * @param options.layoutFile () => absolute path of the layout file
 * @param options.onSaved    (file) => void
 */
async function answerLayoutSave(options, request, response) {
  if (request.method !== 'POST') { response.writeHead(405, { Allow: 'POST' }).end(); return; }
  if (!isLocalOrigin(request)) { sendJson(response, 403, { error: 'Only a page of this dev server can save the layout.' }); return; }
  if (!/^application\/json\b/.test(request.headers['content-type'] || '')) { sendJson(response, 415, { error: 'Send application/json.' }); return; }
  let text;
  try { text = await readBody(request); } catch (error) { sendJson(response, error.status || 400, { error: error.message }); return; }
  const save = parseSave(text);
  if (save.error) { sendJson(response, 400, { error: save.error }); return; }
  const file = options.layoutFile();
  try {
    const notes = saveComponent(file, save.id, save.notes);
    options.onSaved(file);
    sendJson(response, 200, { id: save.id, notes });
  } catch (error) {
    sendJson(response, 500, { error: error.message });
  }
}

module.exports = { answerLayoutSave, isLocalOrigin, parseSave };

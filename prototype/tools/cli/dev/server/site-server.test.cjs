const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startSiteServer } = require('./site-server.cjs');

/** A site folder in tmp with an empty library, served on a free port. */
async function serveSite(context, options) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-server-'));
  fs.mkdirSync(path.join(root, 'data'));
  fs.writeFileSync(path.join(root, 'data/library.json'), JSON.stringify({ name: '@x/ui', version: '1.0.0', entries: [] }));
  const { server, port } = await startSiteServer({ root, host: '127.0.0.1', port: 0, isStrict: false, ...options });
  context.after(() => { server.close(); fs.rmSync(root, { recursive: true, force: true }); });
  return (urlPath) => fetch(`http://127.0.0.1:${server.address().port || port}${urlPath}`);
}

test('the server makes the files for AI tools from the data', async (context) => {
  const get = await serveSite(context, {});
  const response = await get('/llms.txt');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.match(await response.text(), /^# @x\/ui/);
  assert.equal((await get('/llms/none.llms.txt')).status, 404);
});

test('each request reads the site.llms option', async (context) => {
  let isOn = false;
  const get = await serveSite(context, { isLlmsOn: () => isOn });
  assert.equal((await get('/llms-full.txt')).status, 404);
  isOn = true;
  assert.equal((await get('/llms-full.txt')).status, 200);
});

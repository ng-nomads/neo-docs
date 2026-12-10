const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { listenOnFreePort, portsToTry, readWantedPort } = require('./listen-port.cjs');

test('the port comes from --port, then NEO_DOCS_PORT, then PORT, then 8888', () => {
  assert.strictEqual(readWantedPort('9000', { NEO_DOCS_PORT: '9100' }), 9000);
  assert.strictEqual(readWantedPort(undefined, { NEO_DOCS_PORT: '9100', PORT: '9200' }), 9100);
  assert.strictEqual(readWantedPort(undefined, { PORT: '9200' }), 9200);
  assert.strictEqual(readWantedPort(undefined, {}), 8888);
});

test('a port that is not a whole number from 0 to 65535 stops with a clear error', () => {
  assert.throws(() => readWantedPort('abc', {}), /whole number/);
  assert.throws(() => readWantedPort('70000', {}), /whole number/);
});

test('strict mode tries only the wanted port; normal mode ends with any free port', () => {
  assert.deepStrictEqual(portsToTry(8888, true), [8888]);
  const ports = portsToTry(8888, false);
  assert.strictEqual(ports[0], 8888);
  assert.strictEqual(ports[1], 8889);
  assert.strictEqual(ports.at(-1), 0);
});

test('a port in use moves to the next free port, and strict mode fails', async () => {
  const blocker = http.createServer();
  await new Promise((resolve) => blocker.listen(0, '127.0.0.1', resolve));
  const busy = blocker.address().port;
  const server = http.createServer();
  const used = await listenOnFreePort(server, { wanted: busy, host: '127.0.0.1' });
  assert.notStrictEqual(used, busy);
  const strict = http.createServer();
  await assert.rejects(listenOnFreePort(strict, { wanted: busy, host: '127.0.0.1', isStrict: true }), /in use/);
  server.close();
  blocker.close();
});

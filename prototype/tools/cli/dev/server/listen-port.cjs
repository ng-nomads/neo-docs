/*
 * Picks the port of the dev server.
 *
 * Order: `--port <n>`, then the NEO_DOCS_PORT or PORT environment variable, then 8888.
 * If that port is in use, the server tries the next ports (up to TRIES), then any free port
 * that the system gives. With `--strict-port` it stops with an error instead.
 */
const DEFAULT_PORT = 8888;
const TRIES = 20;

/**
 * Reads the wanted port from the options and the environment.
 *
 * @param {string | undefined} option The `--port` value.
 * @param {NodeJS.ProcessEnv} env The environment.
 * @returns {number}
 */
function readWantedPort(option, env = process.env) {
  const text = option ?? env.NEO_DOCS_PORT ?? env.PORT;
  if (text === undefined || text === '') return DEFAULT_PORT;
  const port = Number(text);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`--port must be a whole number from 0 to 65535, not "${text}".`);
  }
  return port;
}

/** The ports to try, in order: the wanted port, the next ones, then 0 (any free port). */
function portsToTry(wanted, isStrict) {
  if (isStrict || wanted === 0) return [wanted];
  const next = Array.from({ length: TRIES }, (_, index) => wanted + 1 + index).filter((port) => port <= 65535);
  return [wanted, ...next, 0];
}

/** Listens on one port. Resolves true when it listens, false when the port is in use. */
function tryListen(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening);
      if (error.code === 'EADDRINUSE' || error.code === 'EACCES') resolve(false);
      else reject(error);
    };
    const onListening = () => { server.off('error', onError); resolve(true); };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

/**
 * Listens on the wanted port, or on the first free one after it.
 *
 * @param {import('http').Server} server The server.
 * @param {{ wanted: number, host: string, isStrict?: boolean }} options
 * @returns {Promise<number>} The port the server listens on.
 */
async function listenOnFreePort(server, { wanted, host, isStrict = false }) {
  for (const port of portsToTry(wanted, isStrict)) {
    if (await tryListen(server, port, host)) return /** @type {import('net').AddressInfo} */ (server.address()).port;
  }
  throw new Error(`Port ${wanted} is in use. Stop the other server, or start without --strict-port to use a free port.`);
}

module.exports = { DEFAULT_PORT, listenOnFreePort, portsToTry, readWantedPort };

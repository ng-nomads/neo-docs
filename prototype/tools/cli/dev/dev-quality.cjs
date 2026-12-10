/**
 * Connects the quality session (quality/run/quality-session.cjs) to `neo-docs dev`:
 * - progress goes to the open pages as `quality` events ("Linting 1 file…");
 * - new results are written into the shell data (library.json and library.js, data/quality/)
 *   and the pages load them in place. While a library job runs, that job's extraction writes
 *   the data; the event then goes out when the job ends (publishPendingQuality).
 * Quality off (and no format on save): no session, nothing runs.
 */
const { createQualitySession } = require('../../quality/run/quality-session.cjs');
const { writeQualityData } = require('../../quality/report/write-quality-data.cjs');

function publishQuality(dev, config) {
  if (dev.isBusy) { dev.isQualityPending = true; return; }
  dev.isQualityPending = false;
  const { version } = writeQualityData(config);
  dev.events.quality({ state: 'done', text: null, version });
}

/** After a library job: sends the quality results that came during it. */
function publishPendingQuality(dev) {
  if (dev.isQualityPending && dev.session) publishQuality(dev, dev.session.config);
}

/** Starts the session for a config, or returns null when quality is off. */
function startDevQuality(dev, config) {
  const quality = config.quality;
  if (!quality.isOn && !quality.format.isOnSave) return null;
  try {
    const session = createQualitySession({
      config,
      onStatus: (text) => dev.events.quality({ state: text ? 'running' : 'idle', text }),
      onResults: () => publishQuality(dev, config),
      log: (line) => console.log(line),
    });
    session.start();
    return session;
  } catch (error) {
    console.log(`neo-docs dev: quality is off: ${error.message}`);
    return null;
  }
}

module.exports = { startDevQuality, publishPendingQuality };

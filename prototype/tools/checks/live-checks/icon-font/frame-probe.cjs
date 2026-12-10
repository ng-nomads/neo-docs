/**
 * The init script of the icon-font check. Playwright runs it in every document of the page, before
 * the page's own scripts, also in the sandboxed preview frames.
 * - Shell document: records when each iframe becomes shown (connected, no `data-waiting`).
 * - Preview document: records when the first icon element is in the DOM (`iconAt`) and when it
 *   shows the glyph (`glyphAt`): its font face has status "loaded" and the ligature text does not
 *   overflow the icon box (a ligature that is not replaced is wider than the box).
 * All times are absolute (performance.timeOrigin + now), so times of different frames compare.
 */
function probeScript() {
  const now = () => performance.timeOrigin + performance.now();
  const ICONS = 'mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-icons';
  const unquote = (name) => name.trim().replace(/^["']|["']$/g, '');

  function watchShell() {
    const records = (window.__frameProbe = []);
    const scan = () => document.querySelectorAll('iframe').forEach((frame) => {
      if (!frame.__probe) { frame.__probe = { id: records.length, src: frame.src, insertedAt: now(), shownAt: 0 }; records.push(frame.__probe); }
      if (!frame.__probe.shownAt && frame.isConnected && !frame.hasAttribute('data-waiting')) frame.__probe.shownAt = now();
    });
    new MutationObserver(scan).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-waiting'] });
  }

  function isFaceLoaded(family) {
    for (const face of document.fonts) if (unquote(face.family) === family && face.status === 'loaded') return true;
    return false;
  }

  function watchPreview() {
    const probe = (window.__iconProbe = { iconAt: 0, glyphAt: 0, text: '', family: '', overflowAtEnd: 0 });
    const tick = () => {
      const icon = [...document.querySelectorAll(ICONS)].find((element) => element.textContent.trim() && element.clientWidth > 0);
      if (!icon) return;
      const time = now();
      if (!probe.iconAt) Object.assign(probe, { iconAt: time, text: icon.textContent.trim() });
      probe.family = unquote(getComputedStyle(icon).fontFamily.split(',')[0]);
      const overflow = icon.scrollWidth - icon.clientWidth;
      probe.overflowAtEnd = overflow;
      if (!probe.glyphAt && isFaceLoaded(probe.family) && overflow <= 1) probe.glyphAt = time;
    };
    new MutationObserver(tick).observe(document, { subtree: true, childList: true, characterData: true });
    setInterval(tick, 8);
    document.fonts.addEventListener('loadingdone', tick);
  }

  if (window.top === window) watchShell();
  else if (/\/preview\/index\.html$/.test(location.pathname)) watchPreview();
}

module.exports = { probeScript };

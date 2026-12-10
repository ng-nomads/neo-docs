// @ts-check
/*
 * Keeps the live frame still when the preview grows: the first height centres the frame, later
 * heights grow it downward only. A new stage width lets it centre again.
 */

/**
 * The stage grid centres its columns vertically, so a taller preview (read view -> editor) would
 * move the component up by half the change. The first height centres the frame. After that the
 * centre column is pinned at its current offset, so the frame grows and shrinks downward only.
 * A new stage width (window resize) releases the pin, so the stage can centre again.
 */
export function anchorFrameTop(session) {
  const column = session.frame.closest('.center-col');
  const grid = column?.parentElement;
  if (!column || !grid || column.style.alignSelf === 'start') return;
  const offset = column.getBoundingClientRect().top - grid.getBoundingClientRect().top;
  column.style.alignSelf = 'start';
  column.style.marginTop = `${Math.max(0, offset)}px`;
}

/**
 * Lets the centre column of the stage centre again.
 *
 * @param {import('./live-session.js').LiveSession} session The live session.
 */
export function releaseFrameTop(session) {
  const column = /** @type {HTMLElement | null} */ (session.frame.closest('.center-col'));
  if (column) column.style.alignSelf = column.style.marginTop = '';
}

/** Releases the pin when the stage width changes. A height change (the frame grew) keeps it. */
export function watchStageWidth(session) {
  let width = session.stage.clientWidth;
  new ResizeObserver(() => {
    if (session.stage.clientWidth === width) return;
    width = session.stage.clientWidth;
    releaseFrameTop(session);
  }).observe(session.stage);
}

// @ts-check
/*
 * Draws the page of the open component, and binds the controls of the Inputs tab.
 */
import { codeSectionHtml } from '../code-viewer/code-section.js';
import { $ } from '../core/dom.js';
import { BY_ID, displayName, state, valuesOf } from '../core/library-state.js';
import { exampleSectionsHtml } from '../examples/example-sections.js';
import { apiSectionHtml } from '../page/api-section.js';
import { decorateMarkdown, docsSectionHtml } from '../page/docs-section.js';
import { headHtml } from '../page/page-head.js';
import { playgroundHtml } from '../playground/playground.js';
import { removePresent, renderPresent } from '../present/present-mode.js';
import { onValues } from './page-events.js';
import { bindControls } from '../stage/notes/note-controls.js';
import { bindStage, refreshMock, stageHtml } from '../stage/stage.js';
import { fillQualityDetails, qualityHtml } from '../quality/quality-line.js';
import { technicalSectionHtml, watchTechnicalSection } from '../page/technical-section.js';

/**
 * Draws the page of the open component.
 *
 * @param {boolean} [shouldScrollTop] True to scroll to the top. True by default.
 * @returns {void}
 */
export function render(shouldScrollTop = true) {
  const entry = BY_ID.get(state.id);
  if (state.view === 'present') { renderPresent(entry); return; }
  removePresent();
  const page = $('#page');
  page.classList.toggle('is-play', state.view === 'playground');
  const body = state.view === 'playground'
    ? playgroundHtml(entry)
    : stageHtml(entry, 'over') + exampleSectionsHtml(entry) + codeSectionHtml(entry) + apiSectionHtml(entry) + technicalSectionHtml(entry) + docsSectionHtml(entry);
  page.innerHTML = headHtml(entry) + qualityHtml(entry) + `<div id="view" role="tabpanel" aria-labelledby="tab-${state.view}">${body}</div>`;
  fillQualityDetails();
  document.title = `${displayName(entry)} · neo-docs`;
  bindStage($('.stage', page), entry, () => onValues(entry));
  if (state.view === 'playground' && state.sideTab === 'inputs') bindAllInputs(entry);
  const markdown = $('#mdBody');
  if (markdown) decorateMarkdown(markdown);
  watchTechnicalSection(entry);
  if (shouldScrollTop) $('#main').scrollTop = 0;
}

/**
 * Makes the controls of the Inputs tab change the values of the component.
 *
 * @param {Entry} entry
 * @returns {void}
 */
export function bindAllInputs(entry) {
  bindControls($('#allInputs'), entry, (name, value) => {
    valuesOf(entry)[name] = value;
    refreshMock($('.stage'), entry);
    onValues(entry, $('#allInputs'));
  });
}

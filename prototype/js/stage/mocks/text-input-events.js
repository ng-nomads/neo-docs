// @ts-check
/* Interactions inside the mocks. Each one emits a real output name from the extracted API. */
import { $ } from '../../core/dom.js';
import { valuesOf } from '../../core/library-state.js';
import { mockState } from './presets.js';
import { emit, refreshMock } from '../stage.js';

const mockStateOf = (entry) => mockState[entry.id] || {};

function bindMockClicks(host, stage, entry) {
  host.addEventListener('click', (event) => {
    const target = event.target.closest('[data-act]');
    if (!target) return;
    const action = target.dataset.act;
    const mock = mockStateOf(entry);
    if (action === 'help') {
      mock.helpOpen = !mock.helpOpen;
      refreshMock(stage, entry);
    } else if (action === 'end') {
      emit(entry, 'endIconClick', undefined);
      if (valuesOf(entry).endIcon === 'cancel') { mock.value = ''; refreshMock(stage, entry); }
    } else if (action === 'edit') {
      mock.editing = true;
      refreshMock(stage, entry);
      $('[data-mock] input', stage)?.focus();
      emit(entry, 'showEditorChange', true);
    } else if (action === 'click') {
      emit(entry, 'click', { native: 'MouseEvent' });
    }
  });
  host.addEventListener('click', (event) => { if (event.target.matches('.m3-field input')) emit(entry, 'activated', undefined); });
}

/** A click on the field frame focuses the input, like the real component. */
function bindMockPointer(host) {
  host.addEventListener('mousedown', (event) => {
    if (event.target.closest('.end-ic')) { event.preventDefault(); return; }
    const isFrame = event.target.closest('.m3-field') && event.target.tagName !== 'INPUT' && !event.target.closest('button');
    if (!isFrame) return;
    event.preventDefault();
    $('input', host)?.focus();
  });
}

/** Blur accepts a changed valid value; Escape rejects it. */
function bindMockFocus(host, stage, entry) {
  host.addEventListener('focusin', (event) => {
    if (!event.target.matches('.m3-field input') || mockStateOf(entry).focus) return;
    mockStateOf(entry).focus = true;
    refreshMock(stage, entry);
  });
  host.addEventListener('focusout', (event) => {
    if (!event.target.matches('.m3-field input')) return;
    const mock = mockStateOf(entry);
    mock.focus = false;
    emit(entry, 'blur', undefined);
    const isInvalid = valuesOf(entry).required && !mock.value;
    if (mock.value !== mock.baseline && !isInvalid) {
      emit(entry, 'valueAccepted', { oldValue: mock.baseline || null, newValue: mock.value || null });
      mock.baseline = mock.value;
    }
    if (mock.editing) { mock.editing = false; emit(entry, 'showEditorChange', false); }
    setTimeout(() => refreshMock(stage, entry));
  });
}

function bindMockTyping(host, stage, entry) {
  host.addEventListener('input', (event) => {
    if (!event.target.matches('.m3-field input')) return;
    mockStateOf(entry).value = event.target.value;
    refreshMock(stage, entry);
  });
  host.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.dataset.act === 'edit') event.target.click();
    const mock = mockStateOf(entry);
    if (event.key !== 'Escape' || !event.target.matches('.m3-field input') || mock.value === mock.baseline) return;
    emit(entry, 'valueRejected', { value: mock.baseline || null, revertedValue: mock.value || null });
    mock.value = mock.baseline;
    refreshMock(stage, entry);
  });
}

/**
 * Connects the pointer, focus and typing events of the text input mock.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function bindMockEvents(stage, entry) {
  const host = $('[data-mock]', stage);
  bindMockClicks(host, stage, entry);
  bindMockPointer(host);
  bindMockFocus(host, stage, entry);
  bindMockTyping(host, stage, entry);
}

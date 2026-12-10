import test from 'node:test';
import assert from 'node:assert/strict';
import { hiddenNoteHtml } from './hidden-note.js';

test('the note names the count and the option', () => {
  const html = hiddenNoteHtml({ hiddenExternals: { count: 12, patterns: ['@angular/*'] } });
  assert.match(html, /12 external items hidden by relations\.exclude\./);
  assert.match(html, /data-hidden-externals/);
});

test('one item uses the singular', () => {
  assert.match(hiddenNoteHtml({ hiddenExternals: { count: 1, patterns: ['rxjs*'] } }), /1 external item hidden by/);
});

test('no note when nothing is hidden or the option is not set', () => {
  assert.equal(hiddenNoteHtml({ hiddenExternals: { count: 0, patterns: ['x'] } }), '');
  assert.equal(hiddenNoteHtml({}), '');
});

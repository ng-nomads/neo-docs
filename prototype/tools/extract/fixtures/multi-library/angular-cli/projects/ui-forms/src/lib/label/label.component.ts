import { Component, input } from '@angular/core';

/** The label of a form field. Same selector as the axis label of @acme/ui-charts. */
@Component({ selector: 'acme-label', template: `<label>{{ text() }}</label>` })
export class LabelComponent {
  /** The label text. */
  readonly text = input('');
}

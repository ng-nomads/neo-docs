import { Component, input } from '@angular/core';

/** The label of a form field. Same selector as the axis label of @ng-nomads/ui-charts. */
@Component({ selector: 'nn-label', template: `<label>{{ text() }}</label>` })
export class LabelComponent {
  /** The label text. */
  readonly text = input('');
}

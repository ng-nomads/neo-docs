import { Component, input } from '@angular/core';

/** The label of a chart axis. Same selector as the label of @ng-nomads/ui-forms. */
@Component({ selector: 'nn-label', template: `<span class="axis-label">{{ text() }}</span>` })
export class AxisLabelComponent {
  /** The axis text. */
  readonly text = input('');
}

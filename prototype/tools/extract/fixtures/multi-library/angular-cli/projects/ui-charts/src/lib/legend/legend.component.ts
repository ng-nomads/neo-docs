import { Component, input } from '@angular/core';

/** The legend of a chart. */
@Component({ selector: 'nn-legend', template: `@for (label of labels(); track label) { <span>{{ label }}</span> }` })
export class LegendComponent {
  /** The series names. */
  readonly labels = input<string[]>([]);
}

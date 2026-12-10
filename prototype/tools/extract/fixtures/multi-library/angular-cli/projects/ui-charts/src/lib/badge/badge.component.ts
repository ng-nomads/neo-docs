import { Component, input } from '@angular/core';

/** A value badge on a chart point. Same class name as the badge of @acme/ui-core. */
@Component({ selector: 'acme-chart-badge', template: `<b>{{ value() }}</b>` })
export class BadgeComponent {
  /** The value to show. */
  readonly value = input(0);
}

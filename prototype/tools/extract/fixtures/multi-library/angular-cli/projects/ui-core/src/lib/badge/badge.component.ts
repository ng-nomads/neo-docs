import { Component, input } from '@angular/core';

/** A small count on top of another part. Same class name as the badge of @acme/ui-charts. */
@Component({ selector: 'acme-badge', template: `<span>{{ count() }}</span>` })
export class BadgeComponent {
  /** The number to show. */
  readonly count = input(0);
}

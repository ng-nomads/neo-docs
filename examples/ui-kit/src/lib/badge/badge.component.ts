import { Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger';

/** A small label that shows a status or a count. */
@Component({
  selector: 'nn-badge',
  template: `<span class="badge" [class]="tone()"><ng-content />{{ count() ?? '' }}</span>`,
  styles: `
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font: 500 12px/1.6 system-ui, sans-serif; }
    .neutral { background: #e4e7eb; color: #323f4b; } .success { background: #c6f7e2; color: #05603a; }
    .warning { background: #fde8b0; color: #7a4b00; } .danger { background: #fdd; color: #8a1c1c; }
  `,
})
export class BadgeComponent {
  /**
   * The colour role of the badge.
   * @anatomy Pick a tone
   */
  readonly tone = input<BadgeTone>('neutral');
  /**
   * A number to show after the content.
   * @anatomy Show a count
   */
  readonly count = input<number | null>(null);
}

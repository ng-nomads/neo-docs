import { Component, input } from '@angular/core';

/** A surface that groups a title and related content. */
@Component({
  selector: 'nn-card',
  template: `
    <section class="card" [class.raised]="isRaised()">
      <h3 class="title">{{ heading() }}</h3>
      @if (subtitle()) { <p class="subtitle">{{ subtitle() }}</p> }
      <div class="body"><ng-content /></div>
    </section>
  `,
  styles: `
    .card { padding: 16px 20px; border: 1px solid #d9e2ec; border-radius: 12px; background: #fff; font: 400 14px/1.5 system-ui, sans-serif; color: #1f2933; min-width: 260px; }
    .raised { box-shadow: 0 4px 16px rgba(16, 24, 40, 0.12); border-color: transparent; }
    .title { margin: 0; font-size: 16px; } .subtitle { margin: 2px 0 8px; color: #52606d; } .body { margin-top: 8px; }
  `,
})
export class CardComponent {
  /**
   * The title of the card.
   * @anatomy Write the header
   */
  readonly heading = input('Card title');
  /**
   * A short line under the title.
   * @anatomy Write the header
   */
  readonly subtitle = input('');
  /**
   * Adds a shadow in place of a border.
   * @anatomy Pick a surface
   */
  readonly isRaised = input(false);
}

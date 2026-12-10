import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Explanation } from './explain-error';

/**
 * What the iframe shows when a component did not render, or rendered nothing. Never a blank.
 * Plain words first: the reason, the fix with a snippet for the docs file, and a link to the
 * parent. The raw error stays in a fold (`.neo-card-message`, read by the live checks).
 */
@Component({
  selector: 'neo-error-card',
  template: `
    @let card = explanation();
    <div class="neo-card" [class.is-info]="card.tone === 'info'" role="alert" data-friendly>
      <p class="neo-card-title">
        <span class="neo-card-mark" aria-hidden="true">{{ card.tone === 'info' ? 'i' : '!' }}</span>
        {{ card.title }}
      </p>
      <p class="neo-card-tag">&lt;{{ selector() }}&gt;</p>
      <p class="neo-card-reason">{{ card.reason }}</p>
      @if (card.parent; as parent) {
        <button type="button" class="neo-card-link" (click)="openEntry.emit(parent.id)">Open &lt;{{ parent.selector }}&gt;</button>
      }
      @if (card.fix) {
        <p class="neo-card-fix">{{ card.fix }}</p>
      }
      @if (card.snippet) {
        <pre class="neo-card-snippet" tabindex="0" aria-label="Snippet for the docs file">{{ card.snippet }}</pre>
      }
      @for (note of notes(); track note) {
        <p class="neo-card-note">{{ note }}</p>
      }
      @if (card.raw) {
        <details class="neo-card-details">
          <summary>Error details</summary>
          <pre class="neo-card-message">{{ card.raw }}</pre>
        </details>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorCardComponent {
  readonly explanation = input.required<Explanation>();
  readonly selector = input.required<string>();
  readonly notes = input<string[]>([]);
  /** The reader wants the page of this entry id (the shell opens it). */
  readonly openEntry = output<string>();
}

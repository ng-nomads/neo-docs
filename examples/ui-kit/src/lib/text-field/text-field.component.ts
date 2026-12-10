import { Component, input, model } from '@angular/core';

/** A single-line text field with a label and a hint. */
@Component({
  selector: 'nn-text-field',
  template: `
    <label class="field">
      <span class="label">{{ label() }}@if (required()) {<span aria-hidden="true"> *</span>}</span>
      <input [value]="value()" [placeholder]="placeholder()" [required]="required()" [disabled]="disabled()" (input)="value.set($any($event.target).value)" />
      @if (hint()) { <span class="hint">{{ hint() }}</span> }
    </label>
  `,
  styles: `
    .field { display: grid; gap: 4px; font: 400 14px/1.3 system-ui, sans-serif; color: #1f2933; }
    .label { font-weight: 500; }
    input { padding: 10px 12px; border: 1px solid #9aa5b1; border-radius: 8px; font: inherit; }
    input:focus { outline: 2px solid #0f766e; outline-offset: 1px; }
    input:disabled { background: #f1f5f9; }
    .hint { color: #52606d; font-size: 12px; }
  `,
})
export class TextFieldComponent {
  /**
   * The text above the field.
   * @anatomy Name the field
   */
  readonly label = input('Name');
  /**
   * A help line below the field.
   * @anatomy Name the field
   */
  readonly hint = input('');
  /**
   * Marks the field as required.
   * @anatomy Name the field
   */
  readonly required = input(false);
  /** The text in the field. Two-way: use `[(value)]`. */
  readonly value = model('');
  /** Grey text that shows while the field is empty. */
  readonly placeholder = input('');
  /**
   * Stops edits.
   * @anatomy Pause editing
   */
  readonly disabled = input(false);
}

import { Component, input, model } from '@angular/core';
import { ButtonComponent, Tone } from '@acme/ui-core';
import { IconComponent } from '@acme/ui-core/icons';

/** A text box with a clear button. It uses acme-button and acme-icon of @acme/ui-core. */
@Component({
  selector: 'acme-text-field',
  imports: [ButtonComponent, IconComponent],
  template: `
    <input [value]="value()" (input)="value.set($any($event.target).value)" />
    <acme-button [tone]="clearTone()" (pressed)="value.set('')"><acme-icon name="close" /></acme-button>
  `,
})
export class TextFieldComponent {
  /** The text in the box. */
  readonly value = model('');
  /** The colour role of the clear button. A type of another library. */
  readonly clearTone = input<Tone>('neutral');
}

import { Component, input, model } from '@angular/core';
import { ButtonComponent, Tone } from '@ng-nomads/ui-core';
import { IconComponent } from '@ng-nomads/ui-core/icons';

/** A text box with a clear button. It uses nn-button and nn-icon of @ng-nomads/ui-core. */
@Component({
  selector: 'nn-text-field',
  imports: [ButtonComponent, IconComponent],
  template: `
    <input [value]="value()" (input)="value.set($any($event.target).value)" />
    <nn-button [tone]="clearTone()" (pressed)="value.set('')"><nn-icon name="close" /></nn-button>
  `,
})
export class TextFieldComponent {
  /** The text in the box. */
  readonly value = model('');
  /** The colour role of the clear button. A type of another library. */
  readonly clearTone = input<Tone>('neutral');
}

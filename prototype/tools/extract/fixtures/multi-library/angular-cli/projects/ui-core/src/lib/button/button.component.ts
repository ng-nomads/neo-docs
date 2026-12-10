import { Component, input, output } from '@angular/core';
import { Tone } from '../tone';

/** A push button. The other libraries use it. */
@Component({
  selector: 'nn-button',
  template: `<button type="button" [class]="tone()" (click)="pressed.emit()"><ng-content /></button>`,
})
export class ButtonComponent {
  /** The colour role. */
  readonly tone = input<Tone>('neutral');
  /** Sent when the button is pressed. */
  readonly pressed = output<void>();
}

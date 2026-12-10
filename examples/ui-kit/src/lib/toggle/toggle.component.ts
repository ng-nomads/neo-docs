import { Component, input, model } from '@angular/core';

/** An on and off switch with a label. */
@Component({
  selector: 'nn-toggle',
  template: `
    <button type="button" role="switch" class="toggle" [attr.aria-checked]="checked()" [disabled]="disabled()" (click)="checked.set(!checked())">
      <span class="track" [class.on]="checked()"><span class="thumb"></span></span>
      <span class="text">{{ label() }}</span>
    </button>
  `,
  styles: `
    .toggle { display: inline-flex; align-items: center; gap: 10px; border: 0; background: none; padding: 4px; cursor: pointer; font: 400 14px/1 system-ui, sans-serif; color: #1f2933; }
    .toggle:disabled { opacity: 0.45; cursor: not-allowed; }
    .track { width: 40px; height: 22px; border-radius: 999px; background: #9aa5b1; position: relative; transition: background 0.15s; }
    .track.on { background: #0f766e; }
    .thumb { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform 0.15s; }
    .on .thumb { transform: translateX(18px); }
  `,
})
export class ToggleComponent {
  /** The state of the switch. Two-way: use `[(checked)]`. */
  readonly checked = model(false);
  /**
   * The text next to the switch.
   * @anatomy Name the switch
   */
  readonly label = input('Notifications');
  /**
   * Stops changes.
   * @anatomy Pause the switch
   */
  readonly disabled = input(false);
}

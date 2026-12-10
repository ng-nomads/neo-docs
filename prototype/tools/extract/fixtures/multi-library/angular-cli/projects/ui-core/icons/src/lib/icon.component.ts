import { Component, input } from '@angular/core';
import { IconName } from './icon-names';

/** One icon. Apps import it from @acme/ui-core/icons, not from @acme/ui-core. */
@Component({ selector: 'acme-icon', template: `<i [attr.data-icon]="name()"></i>` })
export class IconComponent {
  /** The icon to show. */
  readonly name = input.required<IconName>();
}

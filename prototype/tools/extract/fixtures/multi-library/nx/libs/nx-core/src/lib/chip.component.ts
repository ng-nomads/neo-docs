import { Component, input } from '@angular/core';
/** A chip. */
@Component({ selector: 'nx-chip', template: `{{ label() }}` })
export class ChipComponent { readonly label = input(''); }

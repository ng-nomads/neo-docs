import { Component } from '@angular/core';
import { TextFieldComponent } from '@ng-nomads/ui-forms';

/** The demo app shell. It must not appear in the docs. */
@Component({ selector: 'demo-shell', imports: [TextFieldComponent], template: `<nn-text-field />` })
export class DemoShellComponent {}

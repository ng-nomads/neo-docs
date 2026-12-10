import { Component } from '@angular/core';
import { TextFieldComponent } from '@acme/ui-forms';

/** The demo app shell. It must not appear in the docs. */
@Component({ selector: 'demo-shell', imports: [TextFieldComponent], template: `<acme-text-field />` })
export class DemoShellComponent {}

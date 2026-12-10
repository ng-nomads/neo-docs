/* Public API of @acme/ui-forms. */
export * from './lib/text-field/text-field.component';
export * from './lib/label/label.component';
// A re-export of another library's component: it must not become a second ButtonComponent page.
export { ButtonComponent } from '@acme/ui-core';

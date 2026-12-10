/** Finds and presses an acme-button in a test. */
export class ButtonHarness {
  static readonly hostSelector = 'acme-button';
  press(host: HTMLElement): void {
    host.querySelector('button')?.click();
  }
}

/** Finds and presses an nn-button in a test. */
export class ButtonHarness {
  static readonly hostSelector = 'nn-button';
  press(host: HTMLElement): void {
    host.querySelector('button')?.click();
  }
}

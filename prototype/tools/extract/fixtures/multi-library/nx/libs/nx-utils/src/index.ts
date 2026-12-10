/** Not an Angular package (no ng-package.json): skipped unless the config names it. */
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

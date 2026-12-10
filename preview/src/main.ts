// Order matters: the storage shim runs before zone.js (when the config uses it) and before the library loads.
import './boot/memory-storage';
import '../generated/zone';
import { Type } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { startCanvas } from './boot/canvas';
import { loadFonts } from './boot/load-fonts';
import { ExampleRootComponent } from './app/examples/example-root.component';
import { PreviewRootComponent } from './app/preview-root.component';
import { previewConfig } from './app/preview.config';
import { VariantGridComponent } from './app/variants/variant-grid.component';

/** What this iframe shows: `?example=<id>`, `?variants=<entry id>`, or `?entry=<class name>`. */
function rootOf(params: URLSearchParams): Type<unknown> {
  if (params.has('example')) return ExampleRootComponent;
  if (params.has('variants')) return VariantGridComponent;
  return PreviewRootComponent;
}

startCanvas();

/** The fonts load first, so the first paint of the component has them (boot/load-fonts.ts). */
loadFonts()
  .then(() => bootstrapApplication(rootOf(new URLSearchParams(location.search)), previewConfig))
  .catch((error) => {
    const message = `The preview did not start: ${error?.message ?? error}`;
    document.body.dataset['status'] = 'error';
    document.body.textContent = message;
    // The shell shows a frame only after `rendered`, so it must hear about this error too.
    if (window.parent !== window) window.parent.postMessage({ type: 'rendered', status: 'error', errors: [{ code: 'bootstrap', message }] }, '*');
  });

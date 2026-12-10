import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, ErrorHandler } from '@angular/core';

import { changeDetectionProviders } from '../../generated/change-detection';
import { previewProviders } from '../../generated/preview-providers';
import { mockHttpProviders } from './http/mock-backend';
import { RenderErrorLog } from './report/render-error-log';

/**
 * The app providers: zone or zoneless change detection and the library's own providers, both from
 * the neo-docs config (preview.zone, preview.providers), plus the error log of the error card.
 * HTTP: an HttpClient always exists, and its backend is the mock backend (no real network calls).
 */
export const previewConfig: ApplicationConfig = {
  providers: [
    ...changeDetectionProviders,
    provideHttpClient(),
    ...previewProviders,
    ...mockHttpProviders,
    { provide: ErrorHandler, useExisting: RenderErrorLog },
  ],
};

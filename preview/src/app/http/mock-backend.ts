import { Injectable, Injector, inject } from '@angular/core';
import { HttpBackend, HttpErrorResponse, HttpEvent, HttpRequest, HttpResponse, HttpXhrBackend } from '@angular/common/http';
import { Observable } from 'rxjs';

import { ALLOW_NETWORK, EXAMPLE_MOCKS } from '../../../generated/examples/mocks';
import { ShellBridge } from '../bridge/shell-bridge';
import { safeCopy } from '../render/safe-copy';
import { ExampleMock } from './example-mock';

/** The path and query of a request URL, without the origin: `http://x/api/users?a=1` -> `/api/users?a=1`. */
function pathOf(url: string): string {
  try {
    const parsed = new URL(url, 'http://neo-docs.local');
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

const withSlash = (url: string): string => (url.startsWith('/') ? url : `/${url}`);

/** The mock for a request: same method, and the same URL (with or without query and leading slash). */
export function findMock(mocks: ExampleMock[], request: HttpRequest<unknown>): ExampleMock | undefined {
  const full = withSlash(pathOf(request.urlWithParams));
  const bare = full.split('?')[0];
  return mocks.find((mock) => mock.method === request.method && [full, bare].includes(withSlash(mock.url)));
}

/**
 * The HTTP backend of the preview. It answers every request from the mocks of the current example
 * (`?example=<id>`), with their delay and status, so examples never call a real server. A request
 * with no mock fails with a message that names the block to add. Only `preview.network: true` in
 * the config lets an unmocked request go to the network.
 */
@Injectable()
export class NeoMockBackend implements HttpBackend {
  readonly #bridge = inject(ShellBridge);
  readonly #injector = inject(Injector);
  readonly #mocks = EXAMPLE_MOCKS[new URLSearchParams(location.search).get('example') ?? ''] ?? [];

  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const mock = findMock(this.#mocks, request);
    if (!mock && ALLOW_NETWORK) return this.#injector.get(HttpXhrBackend).handle(request);
    return new Observable<HttpEvent<unknown>>((subscriber) => {
      const timer = setTimeout(() => {
        const answer = mock ? this.#answer(request, mock) : this.#missing(request);
        this.#bridge.post({ type: 'output', name: 'http', payload: safeCopy({ request: `${request.method} ${request.urlWithParams}`, status: answer.status }) });
        if (answer instanceof HttpErrorResponse) subscriber.error(answer);
        else {
          subscriber.next(answer);
          subscriber.complete();
        }
      }, mock?.delay ?? 0);
      return () => clearTimeout(timer);
    });
  }

  #answer(request: HttpRequest<unknown>, mock: ExampleMock): HttpResponse<unknown> | HttpErrorResponse {
    const status = mock.status ?? 200;
    const init = { status, url: request.urlWithParams, statusText: status >= 400 ? 'Mock error' : 'OK' };
    return status >= 400 ? new HttpErrorResponse({ ...init, error: mock.body ?? null }) : new HttpResponse({ ...init, body: mock.body ?? null });
  }

  #missing(request: HttpRequest<unknown>): HttpErrorResponse {
    const path = pathOf(request.urlWithParams);
    const message = `No mock for ${request.method} ${path}. Add a block \`\`\`json mock="${request.method} ${path}"\`\`\` under the example.`;
    console.warn(`neo-docs: ${message}`);
    return new HttpErrorResponse({ status: 0, statusText: 'No mock', url: request.urlWithParams, error: { message } });
  }
}

/** Put after the library providers: the last provider of HttpBackend wins. */
export const mockHttpProviders = [NeoMockBackend, { provide: HttpBackend, useExisting: NeoMockBackend }];

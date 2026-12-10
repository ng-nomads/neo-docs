/* Inventory test fixture: services, tokens, guards, resolvers, interceptors. Not part of any library. */
import { Injectable, InjectionToken, inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { CanActivate, CanActivateFn, ResolveFn } from '@angular/router';
import { Row } from './models';

/** The default row. */
export const ROW_TOKEN = new InjectionToken<Row>('row');

/** Loads rows. */
@Injectable({ providedIn: 'root' })
export class RowService {
  private readonly fallback = inject(ROW_TOKEN);

  load(id: string): Row[] {
    return [this.fallback, { ...this.fallback, id }];
  }

  protected secret(): void {}
}

@Injectable()
export class RowGuard implements CanActivate {
  constructor(private readonly rows: RowService) {}

  canActivate(): boolean {
    return this.rows.load('x').length > 0;
  }
}

export const rowAccessGuard: CanActivateFn = () => inject(RowService).load('x').length > 0;

export const rowResolver: ResolveFn<Row> = () => inject(RowService).load('x')[0];

export const rowInterceptor: HttpInterceptorFn = (request, next) => next(request);

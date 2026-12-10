import { Component } from '@angular/core';
import { CardComponent } from '@acme/pkg-core';
/** A table in a card. With no tsconfig paths, @acme/pkg-core resolves through node_modules (workspace link). */
@Component({ selector: 'pkg-table-card', imports: [CardComponent], template: `<pkg-card>table</pkg-card>` })
export class TableCardComponent {}

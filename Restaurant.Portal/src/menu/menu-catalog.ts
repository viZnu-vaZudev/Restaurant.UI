import { Component, input } from '@angular/core';
import { MenuCatalogBase } from '../../../shared/menu-catalog';
import type { components } from '../../../shared/menu-api.generated';

@Component({
  selector: 'restaurant-public-menu',
  templateUrl: '../../../shared/menu-catalog.html',
})
export class MenuCatalog extends MenuCatalogBase {
  override readonly catalog = input.required<components['schemas']['ResolvedMenuCatalog']>();
}

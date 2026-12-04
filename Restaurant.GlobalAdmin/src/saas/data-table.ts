import { Component, input } from '@angular/core';
import type { SaasTable as Table } from '../../../shared/saas/saas-ui';

@Component({
  selector: 'restaurant-saas-table',
  templateUrl: '../../../shared/saas/saas-table.html',
})
export class SaasDataTable {
  readonly table = input.required<Table>();
}

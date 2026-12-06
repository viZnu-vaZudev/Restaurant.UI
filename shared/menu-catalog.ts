import type { components } from './menu-api.generated';

export abstract class MenuCatalogBase {
  abstract catalog: () => components['schemas']['ResolvedMenuCatalog'];
  protected readonly optionGroups = [
    { key: 'variants', label: 'Variants' }, { key: 'portions', label: 'Portions' }, { key: 'addOns', label: 'Add-ons' },
  ] as const;
  protected orderedItems() {
    return [...this.catalog().items].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }
  protected categoryLabel(id: string): string {
    const category = this.catalog().categories.find((entry) => entry.id === id);
    const parent = this.catalog().categories.find((entry) => entry.id === category?.parentId);
    return parent ? `${parent.name} / ${category?.name}` : category?.name ?? '';
  }
  protected priceInr(value: number): string {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);
  }
}

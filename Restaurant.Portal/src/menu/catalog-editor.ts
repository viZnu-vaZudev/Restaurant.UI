import { Component, computed, input, output, signal } from '@angular/core';
import type { Category, CategoryInput, Item, ItemInput, Option } from './menu-api';
import { field, lines, menuOrder, requiredText } from './menu-ui';

import { MenuOfferEditor, readOffer } from './menu-offer-editor';

type OptionGroup = 'variants' | 'portions' | 'addOns';

@Component({
  selector: 'restaurant-catalog-editor',
  imports: [MenuOfferEditor],
  templateUrl: './catalog-editor.html',
})
export class CatalogEditor {
  readonly kind = input.required<'category' | 'item'>();
  readonly category = input<Category>();
  readonly item = input<Item>();
  readonly categories = input.required<Category[]>();
  readonly busy = input(false);
  readonly categorySaved = output<CategoryInput>();
  readonly itemSaved = output<ItemInput>();
  readonly cancelled = output<void>();
  protected readonly validation = signal('');
  protected readonly allergensKnown = signal<boolean | undefined>(undefined);
  protected readonly optionGroups = [
    { key: 'variants', label: 'Variants' },
    { key: 'portions', label: 'Portions' },
    { key: 'addOns', label: 'Add-ons' },
  ] as const;
  protected readonly optionRows = signal<Partial<Record<OptionGroup, { key: number; option?: Option }[]>>>({});
  private nextKey = 30;

  protected readonly categoryChoices = computed(() => {
    const category = this.category();
    const existingParent = this.kind() === 'category' ? category?.parentId : this.item()?.categoryId;
    const categories = this.categories();
    const hasChildren = categories.some(({ parentId }) => parentId === category?.id);
    return menuOrder(categories.filter((choice) => choice.id === existingParent || (!choice.archived &&
      (this.kind() === 'item'
        ? !categories.some(({ id, archived }) => id === choice.parentId && archived)
        : !hasChildren && !choice.parentId && choice.id !== category?.id))));
  });

  protected categoryLabel(category: Category): string {
    const parent = this.categories().find(({ id }) => id === category.parentId);
    return parent ? `${parent.name} / ${category.name}` : category.name;
  }

  protected options(group: OptionGroup): { key: number; option?: Option }[] {
    return this.optionRows()[group] ?? this.item()?.details[group].map((option, key) => ({ key, option })) ?? [];
  }

  protected addOption(group: OptionGroup): void {
    const rows = this.options(group);
    this.optionRows.update((values) => ({ ...values, [group]: [...rows, { key: this.nextKey++ }] }));
  }

  protected removeOption(group: OptionGroup, key: number): void {
    const rows = this.options(group);
    this.optionRows.update((values) => ({ ...values, [group]: rows.filter((row) => row.key !== key) }));
  }

  protected submit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.busy()) return;
    const values = new FormData(event.currentTarget as HTMLFormElement);
    this.validation.set('');
    try {
      const name = requiredText(values, 'name', this.kind() === 'category' ? 'Category name' : 'Item name');
      const sortOrder = Number(field(values, 'sortOrder'));
      const archived = values.has('archived');
      if (this.kind() === 'category') {
        this.categorySaved.emit({
          parentId: field(values, 'category') || null,
          name, sortOrder, archived, version: this.category()?.version ?? 0,
        });
        return;
      }

      const readOptions = (group: OptionGroup, label: string): Option[] => this.options(group).map(({ key }) => ({
        name: requiredText(values, `${group}-${key}-name`, `${label} name`),
        priceAdjustment: Number(field(values, `${group}-${key}-price`)),
      }));
      this.itemSaved.emit({
        categoryId: requiredText(values, 'category', 'Category'),
        name, sortOrder, archived, version: this.item()?.version ?? 0,
        price: Number(field(values, 'price')),
        offer: readOffer(values),
        preparationMinutes: Number(field(values, 'minutes')),
        details: {
          description: field(values, 'description') || null,
          images: lines(field(values, 'images')),
          ingredients: lines(field(values, 'ingredients')),
          allergens: values.has('allergensKnown') ? lines(field(values, 'allergens')) : null,
          dietLabels: lines(field(values, 'dietLabels')),
          variants: readOptions('variants', 'Variant'),
          portions: readOptions('portions', 'Portion'),
          addOns: readOptions('addOns', 'Add-on'),
          spiceOptions: lines(field(values, 'spiceOptions')),
          allowSpecialInstructions: values.has('specialInstructions'),
        },
      });
    } catch (error) {
      if (error instanceof Error) this.validation.set(error.message);
    }
  }
}

import { afterNextRender, Component, DestroyRef, ElementRef, Injector, ViewEncapsulation, computed, inject, input, signal, viewChild } from '@angular/core';
import { MenuCatalog } from './menu-catalog';
import { BranchEditor } from './branch-editor';
import { CatalogEditor } from './catalog-editor';
import {
  menu, type Branch, type BranchManagement, type Catalog, type Category, type CategoryInput,
  type Item, type ItemInput, type OverrideInput, type ResolvedCatalog,
} from './menu-api';
import { menuError, menuOrder, priceInr, requiredText } from './menu-ui';

type Mode = 'master' | 'branch';
type Selection = { kind: 'category'; id: string; category?: Category } | { kind: 'item'; id: string; item?: Item };

@Component({
  selector: 'restaurant-menu-workspace',
  imports: [BranchEditor, CatalogEditor, MenuCatalog],
  templateUrl: './menu-workspace.html',
  styleUrl: './menu.css',
  encapsulation: ViewEncapsulation.None,
})
export class MenuWorkspace {
  readonly tenantId = input.required<string>();
  readonly isOwner = input.required<boolean>();
  protected readonly modeChoice = signal<Mode | undefined>(undefined);
  protected readonly mode = computed(() => this.modeChoice() ?? (this.isOwner() ? 'master' : 'branch'));
  protected readonly branches = signal<Branch[]>([]);
  protected readonly branchId = signal('');
  protected readonly branch = computed(() => this.branches().find(({ id }) => id === this.branchId()));
  protected readonly catalog = signal<Catalog | undefined>(undefined);
  protected readonly branchManagement = signal<BranchManagement | undefined>(undefined);
  protected readonly guestCatalog = signal<ResolvedCatalog | undefined>(undefined);
  protected readonly showGuest = signal(false);
  protected readonly selection = signal<Selection | undefined>(undefined);
  protected readonly branchItem = signal<Item | undefined>(undefined);
  protected readonly branchOverride = computed(() => this.branchManagement()?.overrides.find(({ itemId }) => itemId === this.branchItem()?.id));
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly readError = signal('');
  protected readonly saveError = signal('');
  protected readonly status = signal('');
  protected readonly priceInr = priceInr;
  protected readonly menuOrder = menuOrder;
  private readonly injector = inject(Injector);
  private readonly editorTitle = viewChild<ElementRef<HTMLElement>>('editorTitle');
  private readonly workspaceTitle = viewChild<ElementRef<HTMLElement>>('workspaceTitle');
  private request?: AbortController;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.request?.abort();
    });
  }

  ngOnInit(): void {
    void this.load();
  }

  protected show(mode: Mode): void {
    if (mode === this.mode() || this.saving()) return;
    this.modeChoice.set(mode);
    this.resetEditors();
    void this.load();
  }

  protected chooseBranch(id: string): void {
    if (id === this.branchId() || this.saving()) return;
    this.branchId.set(id);
    this.resetEditors();
    void this.load();
  }

  protected openGuest(): void {
    if (this.saving()) return;
    this.showGuest.update((value) => !value);
    this.resetEditors();
    void this.load();
  }

  protected reload(): void {
    this.resetEditors();
    void this.load();
  }

  protected async load(): Promise<void> {
    this.request?.abort();
    const controller = new AbortController();
    this.request = controller;
    const { signal } = controller;
    this.loading.set(true);
    this.readError.set('');
    this.catalog.set(undefined);
    this.branchManagement.set(undefined);
    this.guestCatalog.set(undefined);
    try {
      const tenantId = this.tenantId();
      if (this.mode() === 'master') {
        const catalog = await menu.catalog(tenantId, signal);
        if (!signal.aborted) this.catalog.set(catalog);
        return;
      }

      const branches = await menu.branches(tenantId, signal);
      if (signal.aborted) return;
      this.branches.set(branches ?? []);
      const branch = this.branch() ?? branches?.[0];
      this.branchId.set(branch?.id ?? '');
      if (!branch) return;
      if (this.showGuest()) {
        const catalog = await menu.guest(tenantId, branch.id, signal);
        if (!signal.aborted) this.guestCatalog.set(catalog);
      } else {
        const management = await menu.branch(tenantId, branch.id, signal);
        if (!signal.aborted) this.branchManagement.set(management);
      }
    } catch (error) {
      if (!signal.aborted) this.readError.set(menuError(error));
    } finally {
      if (!signal.aborted) this.loading.set(false);
    }
  }

  protected editCategory(category?: Category): void {
    this.beginEdit();
    this.selection.set({ kind: 'category', id: category?.id ?? crypto.randomUUID(), category });
    this.focusEditor();
  }

  protected editItem(item?: Item): void {
    this.beginEdit();
    this.selection.set({ kind: 'item', id: item?.id ?? crypto.randomUUID(), item });
    this.focusEditor();
  }

  protected editOverrides(item: Item): void {
    this.beginEdit();
    this.branchItem.set(item);
    this.focusEditor();
  }

  protected closeEditor(): void {
    this.resetEditors();
    this.workspaceTitle()?.nativeElement.focus();
  }

  private resetEditors(): void {
    this.beginEdit();
    this.selection.set(undefined);
    this.branchItem.set(undefined);
  }

  protected saveCategory(id: string, values: CategoryInput): void {
    void this.persist(() => menu.saveCategory(this.tenantId(), id, values), 'Category saved.');
  }

  protected saveItem(id: string, values: ItemInput): void {
    void this.persist(() => menu.saveItem(this.tenantId(), id, values), 'Item saved.');
  }

  protected saveOverride(id: string, values: OverrideInput): void {
    void this.persist(() => menu.saveOverride(this.tenantId(), this.branchId(), id, values), 'Branch overrides saved.');
  }

  protected saveTimeZone(event: SubmitEvent, version: number): void {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    void this.persist(() => menu.saveTimeZone(this.tenantId(), this.branchId(), requiredText(values, 'timeZone', 'Time zone'), version),
      'Branch time zone saved.');
  }

  protected categoryLabel(categories: Pick<Category, 'id' | 'name' | 'parentId'>[], id: string): string {
    const category = categories.find((choice) => choice.id === id);
    const parent = categories.find((choice) => choice.id === category?.parentId);
    return parent && category ? `${parent.name} / ${category.name}` : category?.name ?? '';
  }

  protected overrideFor(overrides: BranchManagement['overrides'], id: string) {
    return overrides.find(({ itemId }) => itemId === id);
  }

  protected hasActiveCategories(categories: Category[]): boolean {
    return categories.some((category) => this.activeCategory(categories, category));
  }

  protected activeItems(catalog: Catalog): Item[] {
    return menuOrder(catalog.items.filter((item) => {
      const category = catalog.categories.find(({ id }) => id === item.categoryId);
      return !item.archived && category && this.activeCategory(catalog.categories, category);
    }));
  }

  private activeCategory(categories: Category[], category: Category): boolean {
    return !category.archived && !categories.some(({ id, archived }) => id === category.parentId && archived);
  }

  private focusEditor(): void {
    afterNextRender(() => this.editorTitle()?.nativeElement.focus(), { injector: this.injector });
  }

  private beginEdit(): void {
    this.saveError.set('');
    this.status.set('');
  }

  private async persist(write: () => Promise<unknown>, success: string): Promise<void> {
    if (this.saving()) return;
    this.beginEdit();
    this.saving.set(true);
    try {
      await write();
      if (this.destroyed) return;
      const focused = this.workspaceTitle()?.nativeElement.ownerDocument.activeElement;
      if (focused?.closest('restaurant-menu-workspace') || focused === focused?.ownerDocument.body) {
        this.closeEditor();
      } else {
        this.resetEditors();
      }
      this.status.set(success);
      await this.load();
    } catch (error) {
      if (!this.destroyed) this.saveError.set(menuError(error));
    } finally {
      if (!this.destroyed) this.saving.set(false);
    }
  }
}

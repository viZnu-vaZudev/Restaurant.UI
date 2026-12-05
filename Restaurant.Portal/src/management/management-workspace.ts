import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { failureMessage } from '../../../shared/saas/saas-ui';
import { management, type Branch, type BranchProfile, type Profile, type ProfileUpdate, type Tenant } from './management-api';
import { MenuWorkspace } from '../menu/menu-workspace';
import { ProfileEditor } from './profile-editor';
import { StaffWorkspace } from './staff-workspace';

type Page = 'restaurant' | 'branches' | 'staff' | 'menu';

@Component({
  selector: 'restaurant-management-workspace',
  imports: [ProfileEditor, StaffWorkspace, MenuWorkspace],
  templateUrl: './management-workspace.html',
})
export class ManagementWorkspace {
  readonly staffOnly = output<boolean>();
  readonly recordsChanged = output<void>();
  protected readonly tenants = signal<Tenant[]>([]);
  protected readonly tenantId = signal('');
  protected readonly tenant = computed(() => this.tenants().find(({ id }) => id === this.tenantId()));
  protected readonly page = signal<Page>('restaurant');
  protected readonly branches = signal<Branch[]>([]);
  protected readonly branchId = signal('');
  protected readonly branch = computed(() => this.branches().find(({ id }) => id === this.branchId()));
  protected readonly restaurantProfile = signal<Profile | undefined>(undefined);
  protected readonly branchProfile = signal<BranchProfile | undefined>(undefined);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private request: AbortController | undefined;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.request?.abort();
    });
    void this.reload();
  }

  protected async reload(): Promise<void> {
    const controller = this.beginLoad();
    try {
      const { items } = await management.tenants(controller.signal);
      if (controller.signal.aborted) return;
      this.tenants.set(items);
      this.staffOnly.emit(items.length > 0 && !items.some(({ isOwner }) => isOwner));
      const tenant = items.find(({ id }) => id === this.tenantId()) ?? items[0];
      if (tenant) this.selectTenant(tenant.id);
      else this.tenantId.set('');
    } catch (error) {
      this.showError(error, controller);
    } finally {
      this.finishLoad(controller);
    }
  }

  protected selectTenant(id: string): void {
    this.tenantId.set(id);
    const tenant = this.tenant();
    this.branchId.set('');
    this.branches.set([]);
    this.page.set(tenant?.isOwner ? 'restaurant' : 'branches');
    void this.loadPage();
  }

  protected show(page: Page): void {
    if (page === this.page()) return;
    this.page.set(page);
    void this.loadPage();
  }

  protected async loadPage(): Promise<void> {
    const controller = this.beginLoad();
    const { signal } = controller;
    const tenant = this.tenant();
    const page = this.page();
    this.restaurantProfile.set(undefined);
    this.branchProfile.set(undefined);
    try {
      if (!tenant) return;
      if (page === 'restaurant' && tenant.isOwner) {
        const profile = await management.profile(tenant.id, signal);
        if (!signal.aborted) this.restaurantProfile.set(profile);
      } else if (page === 'branches') {
        const { items } = await management.branches(tenant.id, signal);
        if (signal.aborted) return;
        this.branches.set(items);
        const branch = items.find(({ id }) => id === this.branchId()) ?? items[0];
        this.branchId.set(branch?.id ?? '');
        if (branch) await this.readBranch(tenant.id, branch.id, signal);
      }
    } catch (error) {
      this.showError(error, controller);
    } finally {
      this.finishLoad(controller);
    }
  }

  protected async selectBranch(branchId: string): Promise<void> {
    if (branchId === this.branchId()) return;
    this.branchId.set(branchId);
    const controller = this.beginLoad();
    this.branchProfile.set(undefined);
    try {
      if (branchId) await this.readBranch(this.tenantId(), branchId, controller.signal);
    } catch (error) {
      this.showError(error, controller);
    } finally {
      this.finishLoad(controller);
    }
  }

  protected readonly saveRestaurant = async (update: ProfileUpdate) => {
    const tenantId = this.tenantId();
    const result = await management.updateProfile(tenantId, update);
    if (!this.destroyed) {
      this.tenants.update((items) => items.map((item) => item.id === tenantId ? { ...item, name: result.name } : item));
      this.recordsChanged.emit();
    }
    return result;
  };

  protected readonly saveBranch = async (update: ProfileUpdate) => {
    const tenantId = this.tenantId();
    const result = await management.updateBranchProfile(tenantId, this.branchId(), update);
    if (!this.destroyed && this.tenantId() === tenantId) {
      this.branches.update((items) => items.map((item) => item.id === result.id ? { ...item, name: result.name } : item));
      this.recordsChanged.emit();
    }
    return result;
  };

  protected readonly reloadProfile = () => { void this.loadPage(); };

  private beginLoad(): AbortController {
    this.request?.abort();
    this.request = new AbortController();
    this.error.set('');
    this.loading.set(true);
    return this.request;
  }

  private finishLoad(controller: AbortController): void {
    if (!controller.signal.aborted) this.loading.set(false);
  }

  private showError(error: unknown, controller: AbortController): void {
    if (!controller.signal.aborted) this.error.set(failureMessage(error));
  }

  private async readBranch(tenantId: string, branchId: string, signal: AbortSignal): Promise<void> {
    const profile = await management.branchProfile(tenantId, branchId, signal);
    if (!signal.aborted) this.branchProfile.set(profile);
  }
}

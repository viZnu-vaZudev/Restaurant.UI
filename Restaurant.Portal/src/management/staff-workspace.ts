import { Component, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { dateTime, failureMessage, SaasFormError } from '../../../shared/saas/saas-ui';
import { actionableError, management, type Branch, type Invitation, type Member, type Role, type RoleInput } from './management-api';

const permissions = [
  { id: 'restaurant.branches.profile.read', label: 'View assigned branch profiles' },
  { id: 'restaurant.branches.profile.write', label: 'Edit assigned branch profiles' },
  { id: 'menu.branches.read', label: 'View assigned branch menus' },
  { id: 'menu.branches.write', label: 'Edit assigned branch menus' },
] as const;

@Component({
  selector: 'restaurant-staff-workspace',
  imports: [NgTemplateOutlet],
  templateUrl: './staff-workspace.html',
  styleUrl: './staff-workspace.css',
})
export class StaffWorkspace implements OnInit {
  readonly tenantId = input.required<string>();
  readonly recordsChanged = output<void>();
  protected readonly permissions = permissions;
  protected readonly formatDate = dateTime;
  protected readonly roles = signal<Role[]>([]);
  protected readonly branches = signal<Branch[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly invitations = signal<Invitation[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly pending = signal('');
  protected readonly result = signal<{ form: string; message: string; error?: boolean } | undefined>(undefined);
  private readonly controller = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.controller.abort());
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    this.result.set(undefined);
    const tenantId = this.tenantId();
    const { signal } = this.controller;
    try {
      const [roles, branches, members, invitations] = await Promise.all([
        management.roles(tenantId, signal), management.branches(tenantId, signal),
        management.staff(tenantId, signal), management.invitations(tenantId, signal),
      ]);
      if (signal.aborted) return;
      this.roles.set(roles.items);
      this.branches.set(branches.items);
      this.members.set(members.items);
      this.invitations.set(invitations.items);
    } catch (error) {
      if (!signal.aborted) this.loadError.set(failureMessage(actionableError(error)));
    } finally {
      if (!signal.aborted) this.loading.set(false);
    }
  }

  protected roleName(roleId: string): string {
    return this.roles().find(({ id }) => id === roleId)?.name ?? 'Unavailable role';
  }

  protected branchNames(branchIds: string[]): string {
    return this.branches().filter(({ id }) => branchIds.includes(id)).map(({ name }) => name).join(', ') || 'No branches assigned';
  }

  protected saveRole(event: SubmitEvent, form: HTMLFormElement, role?: Role): void {
    event.preventDefault();
    const fields = new FormData(form);
    void this.perform(role?.id ?? 'new-role', role ? 'Role saved.' : 'Role created.', async () => {
      const name = String(fields.get('name') ?? '').trim();
      if (!name) throw new SaasFormError('Enter a role name.');
      const body: RoleInput = {
        name, permissions: permissions.map(({ id }) => id).filter((id) => fields.getAll('permissions').includes(id)),
      };
      if (role) {
        const updated = await management.updateRole(this.tenantId(), role.id, { ...body, version: role.version });
        this.roles.update((items) => items.map((item) => item.id === updated.id ? updated : item));
      } else {
        const created = await management.createRole(this.tenantId(), body);
        this.roles.update((items) => [...items, created]);
        form.reset();
      }
    });
  }

  protected invite(event: SubmitEvent, form: HTMLFormElement): void {
    event.preventDefault();
    void this.perform('invite', 'Invitation sent.', async () => {
      const fields = new FormData(form);
      const item = await management.invite(this.tenantId(), {
        email: String(fields.get('email') ?? '').trim(), ...this.assignment(fields),
      });
      this.invitations.update((items) => [...items, item]);
      form.reset();
    });
  }

  protected saveMember(event: SubmitEvent, form: HTMLFormElement, member: Member): void {
    event.preventDefault();
    void this.perform(member.userId, 'Staff assignment saved.', async () => {
      const updated = await management.updateStaff(this.tenantId(), member.userId, {
        ...this.assignment(new FormData(form)), version: member.version,
      });
      this.members.update((items) => items.map((item) => item.userId === updated.userId ? updated : item));
    });
  }

  protected removeMember(member: Member): void {
    void this.perform('staff', 'Staff access removed.', async () => {
      await management.removeStaff(this.tenantId(), member.userId, member.version);
      this.members.update((items) => items.filter(({ userId }) => userId !== member.userId));
    }, member.userId);
  }

  protected revoke(invitation: Invitation): void {
    void this.perform('invitations', 'Invitation revoked.', async () => {
      await management.revoke(this.tenantId(), invitation.id);
      this.invitations.update((items) => items.filter(({ id }) => id !== invitation.id));
    }, invitation.id);
  }

  private assignment(fields: FormData): { roleId: string; branchIds: string[] } {
    const roleId = String(fields.get('roleId') ?? '');
    const branchIds = fields.getAll('branchIds').map(String);
    if (!roleId) throw new SaasFormError('Select a role.');
    if (branchIds.length > 100) throw new SaasFormError('Select at most 100 branches.');
    return { roleId, branchIds };
  }

  private async perform(form: string, message: string, action: () => Promise<void>, pendingId = form): Promise<void> {
    if (this.pending()) return;
    this.pending.set(pendingId);
    this.result.set(undefined);
    try {
      await action();
      if (this.controller.signal.aborted) return;
      this.result.set({ form, message });
      this.recordsChanged.emit();
    } catch (error) {
      if (!this.controller.signal.aborted) this.result.set({ form: pendingId, message: failureMessage(actionableError(error)), error: true });
    } finally {
      this.pending.set('');
    }
  }
}

import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SaasRequestError } from '../../../shared/saas/saas-ui';
import type { BranchProfile, ProfileUpdate } from './management-api';
import { ProfileEditor } from './profile-editor';

const profile: BranchProfile = {
  id: 'branch-a', name: 'Branch A', address: null, phone: null, email: null, version: 4,
  branding: { welcomeMessage: 'Branch welcome' },
  effectiveBranding: { welcomeMessage: 'Branch welcome', language: 'ml' },
  inheritedBranding: { welcomeMessage: 'Restaurant welcome', language: 'ml' },
};

function createEditor(persist: (update: ProfileUpdate) => Promise<BranchProfile>) {
  const fixture = TestBed.createComponent(ProfileEditor);
  fixture.componentRef.setInput('profile', profile);
  fixture.componentRef.setInput('inherited', profile.inheritedBranding);
  fixture.componentRef.setInput('editable', true);
  fixture.componentRef.setInput('persist', persist);
  fixture.componentRef.setInput('refresh', vi.fn());
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  return {
    host,
    field: host.querySelector<HTMLTextAreaElement>('#branding-welcomeMessage')!,
    edit(value: string) {
      this.field.value = value;
      this.field.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    },
    submit() {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      fixture.detectChanges();
    },
    async feedback(role: string) {
      return vi.waitFor(() => {
        fixture.detectChanges();
        const content = host.querySelector(`[role="${role}"]`)?.textContent;
        expect(content).toBeTruthy();
        return content;
      });
    },
  };
}

describe('Branch profile editor', () => {
  it('previews and saves a cleared override while retaining the inherited language', async () => {
    const persist = vi.fn<(update: ProfileUpdate) => Promise<BranchProfile>>().mockResolvedValue({
      ...profile, version: 5, branding: { welcomeMessage: null }, effectiveBranding: profile.inheritedBranding,
    });
    const editor = createEditor(persist);
    expect(editor.host.querySelector('.branding-preview')?.textContent).toContain('Branch welcome');
    editor.edit('');
    const preview = editor.host.querySelector('.branding-preview');
    expect(preview?.textContent).toContain('Restaurant welcome');
    expect(preview?.getAttribute('lang')).toBe('ml');
    editor.submit();
    expect(await editor.feedback('status')).toBe('Profile saved.');
    expect(persist).toHaveBeenCalledWith(expect.objectContaining({
      version: 4, branding: { welcomeMessage: null },
    }));
    editor.submit();
    expect(persist).toHaveBeenLastCalledWith(expect.objectContaining({ version: 5 }));
  });

  it('retains the draft and offers a reload after a stale write', async () => {
    const persist = vi.fn<(update: ProfileUpdate) => Promise<BranchProfile>>()
      .mockRejectedValue(new SaasRequestError(409));
    const editor = createEditor(persist);
    editor.edit('Unsaved welcome');
    editor.submit();
    expect(await editor.feedback('alert')).toContain('Refresh and try again');
    expect(editor.field.value).toBe('Unsaved welcome');
    expect(editor.host.querySelector('.branding-preview')?.textContent).toContain('Unsaved welcome');
  });
});

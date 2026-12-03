import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SaasRequestError, type SaasAction } from '../../../shared/saas/saas-ui';
import { SaasActionForm } from './action-form';

function createForm(execute: SaasAction['execute']) {
  const fixture = TestBed.createComponent(SaasActionForm);
  fixture.componentRef.setInput('action', {
    id: 'tenant',
    title: 'Create a draft tenant',
    submitLabel: 'Create tenant',
    fields: [{ key: 'name', label: 'Restaurant name', required: true }],
    execute,
  } satisfies SaasAction);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  const field = host.querySelector('input')!;
  const form = host.querySelector('form')!;
  return {
    field,
    host,
    edit(name: string) {
      field.value = name;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    },
    submit() {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      fixture.detectChanges();
    },
    async message(role: string) {
      return vi.waitFor(() => {
        fixture.detectChanges();
        const content = host.querySelector(`[role="${role}"]`)?.textContent;
        expect(content).toBeTruthy();
        return content;
      });
    },
  };
}

describe('SaaS action form', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('identifies a blank required field and skips the request', async () => {
    const execute = vi.fn<SaasAction['execute']>();
    const form = createForm(execute);
    form.edit('   ');
    form.submit();

    expect(execute).not.toHaveBeenCalled();
    expect(form.field.getAttribute('aria-invalid')).toBe('true');
    expect(form.host.querySelector('#tenant-name-description')?.textContent).toContain('Enter or select a value.');
    expect(await form.message('alert')).toContain('Correct the highlighted fields');
  });

  it('retains the request ID across a retry and reports the outcome', async () => {
    const requestId = '35d323fc-bfd1-4989-adaf-1fe42794dee7';
    const randomUUID = vi.fn(() => requestId);
    vi.stubGlobal('crypto', { randomUUID, subtle: { digest: async () => new Uint8Array([1]).buffer } });
    const execute = vi.fn<SaasAction['execute']>()
      .mockRejectedValueOnce(new SaasRequestError(503))
      .mockResolvedValueOnce(undefined);
    const form = createForm(execute);
    form.edit('Test Restaurant');
    form.submit();

    expect(await form.message('alert')).toContain('Try again');
    expect(form.field.value).toBe('Test Restaurant');
    form.submit();

    expect(await form.message('status')).toBe('Saved.');
    expect(execute.mock.calls).toEqual([
      [{ name: 'Test Restaurant' }, requestId],
      [{ name: 'Test Restaurant' }, requestId],
    ]);
    expect(randomUUID).toHaveBeenCalledOnce();
  });
});

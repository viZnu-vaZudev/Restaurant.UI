import { Component, computed, input, signal } from '@angular/core';
import {
  FormControl, FormRecord, ReactiveFormsModule, Validators, type ValidatorFn,
} from '@angular/forms';
import { failureMessage, type SaasAction, type SaasField } from '../../../shared/saas/saas-ui';

function fieldValidators(field: SaasField): ValidatorFn[] {
  const validators: ValidatorFn[] = [];
  if (field.required) {
    validators.push(Validators.required, (control) =>
      typeof control.value === 'string' && !control.value.trim() ? { required: true } : null);
  }
  if (field.type === 'email') validators.push(Validators.email);
  if (field.min !== undefined) validators.push(Validators.min(field.min));
  if (field.max !== undefined) validators.push(Validators.max(field.max));
  if (field.minLength !== undefined) validators.push(Validators.minLength(field.minLength));
  if (field.maxLength !== undefined) validators.push(Validators.maxLength(field.maxLength));
  if (field.type === 'number') {
    validators.push((control) => {
      if (!control.value) return null;
      const current = Number(control.value);
      const step = Number(field.step ?? '1');
      const units = current / step;
      return Number.isFinite(current) && Math.abs(units - Math.round(units)) < 0.000001
        ? null : { step: true };
    });
  }
  return validators;
}

@Component({
  selector: 'restaurant-saas-action',
  imports: [ReactiveFormsModule],
  templateUrl: '../../../shared/saas/saas-form.html',
})
export class SaasActionForm {
  readonly action = input.required<SaasAction>();
  protected readonly pending = signal(false);
  protected readonly reviewing = signal(false);
  protected readonly notice = signal('');
  protected readonly error = signal('');
  protected readonly form = computed(() => new FormRecord(
    Object.fromEntries(this.action().fields.map((field) => [
      field.key, new FormControl(field.initial ?? '', { nonNullable: true, validators: fieldValidators(field) }),
    ])),
  ));
  private request: { fingerprint: string; id: string } | undefined;

  protected async submit(): Promise<void> {
    if (this.pending()) return;
    const form = this.form();
    const action = this.action();
    this.notice.set('');
    this.error.set('');
    if (form.invalid) {
      form.markAllAsTouched();
      this.error.set('Correct the highlighted fields before continuing.');
      return;
    }

    if (action.requiresConfirmation && !this.reviewing()) { this.reviewing.set(true); return; }
    this.pending.set(true);
    try {
      const values = Object.fromEntries(
        Object.entries(form.getRawValue()).map(([key, entry]) => [key, String(entry ?? '')]),
      );
      const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest(
        'SHA-256', new TextEncoder().encode(JSON.stringify(values)),
      ))).join('.');
      if (this.request?.fingerprint !== fingerprint) {
        this.request = { fingerprint, id: crypto.randomUUID() };
      }
      await action.execute(values, this.request.id);
      this.request = undefined;
      this.reviewing.set(false);
      form.reset();
      this.notice.set(action.successMessage ?? 'Saved.');
    } catch (error) {
      this.error.set(failureMessage(error));
    } finally {
      this.pending.set(false);
    }
  }

  protected fieldError(field: SaasField): string {
    const errors = this.form().controls[field.key]?.errors;
    if (errors?.['required']) return 'Enter or select a value.';
    if (errors?.['email']) return 'Enter an email address.';
    if (errors?.['minlength']) return `Use at least ${field.minLength} characters.`;
    if (errors?.['maxlength']) return `Use at most ${field.maxLength} characters.`;
    if (errors?.['min']) return `Enter at least ${field.min}.`;
    if (errors?.['max']) return `Enter no more than ${field.max}.`;
    if (errors?.['step']) return `Enter a number in increments of ${field.step ?? 1}.`;
    return 'Check this value.';
  }
}

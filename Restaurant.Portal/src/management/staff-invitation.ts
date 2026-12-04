import { Component, computed, input, output } from '@angular/core';
import { SaasFormError, SaasRequestError, value, type SaasAction } from '../../../shared/saas/saas-ui';
import { SaasActionForm } from '../saas/action-form';
import { actionableError, management } from './management-api';

@Component({
  selector: 'restaurant-staff-invitation',
  imports: [SaasActionForm],
  template: `
    <section class="saas-space surface" aria-label="Staff invitation">
      <restaurant-saas-action [action]="action()" />
    </section>
  `,
})
export class StaffInvitation {
  readonly anonymous = input.required<boolean>();
  readonly accepted = output<void>();

  protected readonly action = computed<SaasAction>(() => {
    const anonymous = this.anonymous();
    return {
      id: 'staff-invitation',
      title: anonymous ? 'Create an account with a staff invitation' : 'Accept a staff invitation',
      submitLabel: anonymous ? 'Create staff account' : 'Accept staff invitation',
      successMessage: anonymous ? 'Staff account created. Use the Sign in link to continue.' : 'Staff invitation accepted.',
      fields: [
        { key: 'token', label: 'Staff invitation code', type: 'password', required: true, minLength: 64, maxLength: 64 },
        ...(anonymous ? [
          { key: 'displayName', label: 'Your name', required: true, maxLength: 128 },
          { key: 'password', label: 'Password', type: 'password' as const, required: true, minLength: 12, maxLength: 128 },
        ] : []),
      ],
      execute: async (values) => {
        const token = value(values, 'token');
        if (!/^[a-f0-9]{64}$/i.test(token)) {
          throw new SaasFormError('Enter the 64-character staff invitation code from your email.');
        }
        try {
          if (anonymous) {
            await management.register({ token, displayName: value(values, 'displayName'), password: values['password'] ?? '' });
          } else {
            await management.accept({ token });
            this.accepted.emit();
          }
        } catch (error) {
          const action = actionableError(error);
          if (action !== error) throw action;
          if (error instanceof SaasRequestError) {
            if (anonymous && error.status === 409) {
              throw new SaasFormError('If you already have an account, sign in with the invited email and accept the invitation there.');
            }
            if (error.status === 400 || error.status === 404 || error.status === 409) {
              throw new SaasFormError('Check the invitation code or ask the restaurant owner to send a new invitation.');
            }
            if (error.status === 403) {
              throw new SaasFormError('Sign in with the email address that received the staff invitation.');
            }
          }
          throw error;
        }
      },
    };
  });
}

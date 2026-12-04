import { Component, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { actionableError, type Branding, type BranchProfile, type Profile, type ProfileUpdate } from './management-api';
import { failureMessage } from '../../../shared/saas/saas-ui';

const brandingFields = [
  { key: 'logoUrl', label: 'Logo URL', type: 'url', maxLength: 2048 },
  { key: 'bannerUrl', label: 'Cover or banner URL', type: 'url', maxLength: 2048 },
  { key: 'primaryColor', label: 'Primary color', type: 'text', maxLength: 7, pattern: '#[0-9a-fA-F]{6}' },
  { key: 'secondaryColor', label: 'Secondary color', type: 'text', maxLength: 7, pattern: '#[0-9a-fA-F]{6}' },
  { key: 'contactEmail', label: 'Public contact email', type: 'email', maxLength: 254 },
  { key: 'contactPhone', label: 'Public contact phone', type: 'tel', maxLength: 50 },
  { key: 'websiteUrl', label: 'Website URL', type: 'url', maxLength: 2048 },
  { key: 'facebookUrl', label: 'Facebook URL', type: 'url', maxLength: 2048 },
  { key: 'instagramUrl', label: 'Instagram URL', type: 'url', maxLength: 2048 },
  { key: 'welcomeMessage', label: 'Welcome message', type: 'textarea', maxLength: 500 },
  { key: 'thanksMessage', label: 'Thanks message', type: 'textarea', maxLength: 500 },
] as const;

type BrandingKey = typeof brandingFields[number]['key'];
const languages = { en: 'English', ml: 'Malayalam', hi: 'Hindi' };

@Component({
  selector: 'restaurant-profile-editor',
  imports: [FormsModule],
  templateUrl: './profile-editor.html',
  styleUrl: './profile-editor.css',
})
export class ProfileEditor {
  readonly profile = input.required<Profile>();
  readonly inherited = input<Branding>();
  readonly editable = input.required<boolean>();
  readonly persist = input.required<(update: ProfileUpdate) => Promise<Profile | BranchProfile>>();
  readonly refresh = input.required<() => void>();

  protected readonly brandingFields = brandingFields;
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly saved = signal<Profile | BranchProfile | undefined>(undefined);
  protected readonly changes = signal<ProfileUpdate | undefined>(undefined);
  protected readonly draft = computed(() => this.changes() ?? this.saved() ?? this.profile());
  protected readonly preview = computed(() => {
    const draft = this.draft().branding;
    const saved = this.saved();
    const base = saved && 'inheritedBranding' in saved ? saved.inheritedBranding : this.inherited();
    return Object.fromEntries(Object.keys({ ...base, ...draft }).map((key) => {
      const field = key as keyof Branding;
      return [field, draft[field] || base?.[field] || null];
    })) as Branding;
  });
  protected readonly languageName = computed(() => languages[this.preview().language ?? 'en']);

  protected updateDetails(field: 'name' | 'address' | 'phone' | 'email', value: string): void {
    this.changes.set({ ...this.draft(), [field]: value });
  }

  protected updateBranding(field: BrandingKey, value: string): void {
    const draft = this.draft();
    this.changes.set({ ...draft, branding: { ...draft.branding, [field]: value.trim() || null } });
  }

  protected updateLanguage(value: string): void {
    const draft = this.draft();
    this.changes.set({ ...draft, branding: { ...draft.branding,
      language: value === 'en' || value === 'ml' || value === 'hi' ? value : null } });
  }

  protected webUrl(value: string | null | undefined): string | null {
    if (!value) return null;
    try {
      const url = new URL(value);
      return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname && !url.username && !url.password
        ? url.href : null;
    } catch {
      return null;
    }
  }

  protected color(value: string | null | undefined, fallback: string): string {
    return value && /^#[\da-f]{6}$/i.test(value) ? value : fallback;
  }

  protected async save(): Promise<void> {
    if (this.pending() || !this.editable()) return;
    const { name, address, phone, email, version, branding } = this.draft();
    this.error.set('');
    this.notice.set('');
    if (!name.trim()) {
      this.error.set('Enter a profile name.');
      return;
    }
    const invalidUrl = brandingFields.find((field) =>
      field.type === 'url' && branding[field.key] && !this.webUrl(branding[field.key]));
    if (invalidUrl) {
      this.error.set(`${invalidUrl.label} must start with https:// or http:// and contain no embedded credentials.`);
      return;
    }
    this.pending.set(true);
    try {
      const result = await this.persist()({ name: name.trim(), address: address?.trim() || null,
        phone: phone?.trim() || null, email: email?.trim() || null, version, branding });
      this.saved.set(result);
      this.changes.set(undefined);
      this.notice.set('Profile saved.');
    } catch (error) {
      this.error.set(failureMessage(actionableError(error)));
    } finally {
      this.pending.set(false);
    }
  }
}

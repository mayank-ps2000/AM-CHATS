export interface RegionOption {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
  minDigits: number;
  maxDigits: number;
  placeholder: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const REGIONS: RegionOption[] = [
  { code: 'IN', name: 'India', dialCode: '+91', flag: 'IN', minDigits: 10, maxDigits: 10, placeholder: '98765 43210' },
  { code: 'US', name: 'United States', dialCode: '+1', flag: 'US', minDigits: 10, maxDigits: 10, placeholder: '(415) 555-0192' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: 'GB', minDigits: 10, maxDigits: 10, placeholder: '7700 900077' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: 'AE', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: 'SG', minDigits: 8, maxDigits: 8, placeholder: '8123 4567' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: 'AU', minDigits: 9, maxDigits: 9, placeholder: '412 345 678' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: 'CA', minDigits: 10, maxDigits: 10, placeholder: '(416) 555-0148' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: 'DE', minDigits: 10, maxDigits: 11, placeholder: '151 23456789' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: 'FR', minDigits: 9, maxDigits: 9, placeholder: '6 12 34 56 78' },
  { code: 'ES', name: 'Spain', dialCode: '+34', flag: 'ES', minDigits: 9, maxDigits: 9, placeholder: '612 34 56 78' },
  { code: 'BR', name: 'Brazil', dialCode: '+55', flag: 'BR', minDigits: 10, maxDigits: 11, placeholder: '11 91234-5678' },
  { code: 'JP', name: 'Japan', dialCode: '+81', flag: 'JP', minDigits: 10, maxDigits: 10, placeholder: '90-1234-5678' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: 'SA', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', flag: 'NG', minDigits: 10, maxDigits: 10, placeholder: '802 123 4567' },
  { code: 'ID', name: 'Indonesia', dialCode: '+62', flag: 'ID', minDigits: 9, maxDigits: 12, placeholder: '812-3456-7890' },
  { code: 'PH', name: 'Philippines', dialCode: '+63', flag: 'PH', minDigits: 10, maxDigits: 10, placeholder: '917 123 4567' },
];

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr' },
];

export function getRegionByCode(code: string): RegionOption {
  return REGIONS.find((r) => r.code === code) || REGIONS[0];
}

export function getLanguageByCode(code: string): LanguageOption {
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
}

export function stripDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function normalizePhoneE164(dialCode: string, localNumber: string): string {
  const cleanDial = dialCode.startsWith('+') ? `+${stripDigits(dialCode)}` : `+${stripDigits(dialCode)}`;
  const digits = stripDigits(localNumber).replace(/^0+/, '');
  return `${cleanDial}${digits}`;
}

export function validatePhoneNumber(
  countryCode: string,
  localNumber: string,
): { valid: boolean; e164: string; error?: string } {
  const region = getRegionByCode(countryCode);
  const digits = stripDigits(localNumber).replace(/^0+/, '');
  if (!digits) {
    return { valid: false, e164: '', error: 'Enter your phone number to continue.' };
  }
  if (digits.length < region.minDigits || digits.length > region.maxDigits) {
    const expected =
      region.minDigits === region.maxDigits
        ? `${region.minDigits} digits`
        : `${region.minDigits}–${region.maxDigits} digits`;
    return {
      valid: false,
      e164: '',
      error: `Enter a valid ${region.name} mobile number (${expected}).`,
    };
  }
  const e164 = normalizePhoneE164(region.dialCode, digits);
  if (!/^\+[1-9][0-9]{5,15}$/.test(e164)) {
    return { valid: false, e164: '', error: 'Enter a valid international phone number.' };
  }
  return { valid: true, e164 };
}

export function maskPhoneNumber(e164: string): string {
  if (!e164 || e164.length < 6) return e164;
  const prefix = e164.slice(0, e164.startsWith('+1') ? 2 : 3);
  const tail = e164.slice(-4);
  const hiddenCount = Math.max(2, e164.length - prefix.length - 4);
  return `${prefix} ${'•'.repeat(Math.min(hiddenCount, 6))} ${tail}`;
}

export function formatConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatMessageTime(dateInput: Date | number | string | null | undefined): string {
  if (!dateInput) return '';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatListTimestamp(dateInput: Date | number | string | null | undefined): string {
  if (!dateInput) return '';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return formatMessageTime(date);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export async function hashPhoneE164(e164: string): Promise<string> {
  const normalized = e164.trim();
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

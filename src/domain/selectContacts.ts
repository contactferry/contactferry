import { toAsciiDigits } from './sanitize';
import type { Contact } from './types';

export type Scope = 'all' | 'saved' | 'unsaved';

export function filterByScope(contacts: readonly Contact[], scope: Scope): readonly Contact[] {
  if (scope === 'all') return contacts;
  return contacts.filter((contact) => contact.isSaved === (scope === 'saved'));
}

/** Matches names, and phone numbers typed in any digits or spacing. */
export function searchContacts(contacts: readonly Contact[], query: string): readonly Contact[] {
  const text = query.trim().toLowerCase();
  if (!text) return contacts;

  const compact = toAsciiDigits(text).replace(/[\s()+-]/g, '');
  const digits = /^\d+$/.test(compact) ? compact : null;
  return contacts.filter(
    (contact) =>
      contact.name.toLowerCase().includes(text) ||
      contact.pushName.toLowerCase().includes(text) ||
      (digits !== null && contact.phone.includes(digits)),
  );
}

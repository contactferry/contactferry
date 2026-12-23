import { hasLetter } from './sanitize';
import type { Contact } from './types';

const HAMZA_ALEF = /[أإ]/g;

/**
 * Saved people first, and within each half, names that can be read first. Names
 * follow the alphabet of `locale`. Arabic names treat أ, إ and ا as one letter in
 * every language, as Arabic phone books do; otherwise ابتسام would follow أحمد.
 */
export function sortContacts(contacts: readonly Contact[], locale: string): Contact[] {
  const { compare } = new Intl.Collator(locale, { numeric: true, ignorePunctuation: true });
  const rank = ({ isSaved, name }: Contact) => (isSaved ? 0 : 2) + (hasLetter(name) ? 0 : 1);
  return contacts
    .map((contact) => ({ contact, rank: rank(contact), key: (contact.name || contact.phone).replace(HAMZA_ALEF, 'ا') }))
    .sort((a, b) => a.rank - b.rank || compare(a.key, b.key))
    .map(({ contact }) => contact);
}

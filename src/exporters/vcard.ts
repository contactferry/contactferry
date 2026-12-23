import type { Contact } from '../domain/types';

const CRLF = '\r\n';

export type CardFields = Pick<Contact, 'name' | 'phone' | 'tags'>;

export const escapeValue = (text: string): string =>
  text.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');

function toCard(contact: CardFields): string {
  // FN is mandatory, so a nameless contact is labelled with its number.
  const name = escapeValue(contact.name || contact.phone);
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${name}`,
    `N:;${name};;;`,
    `TEL;TYPE=CELL:${contact.phone}`,
    ...(contact.tags.length > 0 ? [`CATEGORIES:${contact.tags.map(escapeValue).join(',')}`] : []),
    'END:VCARD',
    '',
  ].join(CRLF);
}

/** vCard 3.0, the version iOS, Android and Google Contacts all import. */
export const toVCard = (contacts: readonly CardFields[]): string => contacts.map(toCard).join('');

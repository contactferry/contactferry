import type { Contact } from '../domain/types';

const BOM = '\uFEFF';
const CRLF = '\r\n';
const HEADER = 'First Name,Phone 1 - Label,Phone 1 - Value';
/** Google's own column name, and what it expects between several labels. */
const LABELS_COLUMN = 'Labels';
const LABEL_SEPARATOR = ' ::: ';

const quote = (value: string): string => `"${value.replaceAll('"', '""')}"`;

/** Stops spreadsheets from running a contact's name as a formula. */
const quoteText = (value: string): string => quote(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

/**
 * CSV for Google Contacts. The phone column gets no apostrophe: its type
 * guarantees `+` and digits, and Google would import the apostrophe literally.
 * Nameless contacts keep an empty name, which Google shows as the number.
 */
export function toGoogleCsv(contacts: readonly Contact[]): string {
  const hasTags = contacts.some(({ tags }) => tags.length > 0);
  const rows = contacts.map(({ name, phone, tags }) =>
    [quoteText(name), 'Mobile', quote(phone), ...(hasTags ? [quoteText(tags.join(LABEL_SEPARATOR))] : [])].join(','),
  );
  return BOM + [hasTags ? `${HEADER},${LABELS_COLUMN}` : HEADER, ...rows, ''].join(CRLF);
}

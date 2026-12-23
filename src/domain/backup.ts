import { toAsciiDigits } from './sanitize';
import type { Contact } from './types';

export type BackupFormat = 'vcf' | 'csv';

export type BackupParseResult =
  | { ok: true; format: BackupFormat; phones: string[] }
  | { ok: false; reason: 'unrecognised' | 'noPhones' };

const VCARD_START = /^\uFEFF?\s*BEGIN:VCARD/i;
// Optional group, then TEL; a quoted parameter may itself contain ':' or ';'.
const TEL_LINE = /^(?:[\w-]+\.)?TEL((?:;(?:"[^"]*"|[^;:"])*)*):(.*)$/i;
// Google "Phone 1 - Value", Outlook "Mobile Phone" and friends, or a plain header.
const PHONE_HEADER =
  /^(?:phone \d+ - value|(?:primary|home|business|work|mobile|other|company main|car|radio|assistant's) phone(?: \d+)?|phone|mobile)$/i;
// A spreadsheet that rewrote a number as 9.65E+10 has lost digits.
const SCIENTIFIC = /\d[eE]\+\d/;

/** Shortest national number trusted to identify a contact by its ending. */
const MIN_SUFFIX = 7;

/** Reduces a written number to its digits, keeping a leading `+`. */
function cleanNumber(raw: string): string | null {
  const text = toAsciiDigits(raw);
  const digits = text.replace(/\D/g, '');
  if (!digits || SCIENTIFIC.test(text)) return null;
  return /^[^\d+]*\+/.test(text) ? `+${digits}` : digits;
}

function telValue(line: string): string | null {
  const match = TEL_LINE.exec(line);
  if (!match) return null;
  const [, params = '', value = ''] = match;

  // vCard 2.1 may encode the value; read undecoded, "=39" would add false digits.
  const decoded = /QUOTED-PRINTABLE/i.test(params)
    ? value.replace(/=([0-9A-F]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    : value;
  // A tel: URI carries parameters such as ";ext=12" after the number.
  return /^tel:/i.test(decoded) ? (decoded.slice(4).split(';')[0] ?? '') : decoded;
}

const vcardNumbers = (text: string): string[] =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')
    .flatMap((line) => telValue(line) ?? []);

/** RFC 4180 records. A quote only opens a quoted field at the field's start. */
function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, field]);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) rows.push([...row, field]);
  return rows;
}

/** `null` when neither delimiter gives a header with a phone column. */
function csvNumbers(text: string): string[] | null {
  const body = text.replace(/^\uFEFF/, '');
  for (const delimiter of [',', ';']) {
    const [header = [], ...rows] = parseCsv(body, delimiter);
    const columns = header.flatMap((title, i) => (PHONE_HEADER.test(title.trim()) ? [i] : []));
    if (columns.length === 0) continue;
    // Google joins several numbers in one cell with " ::: ".
    return rows.flatMap((row) => columns.flatMap((i) => (row[i] ?? '').split(':::')));
  }
  return null;
}

/** Reads the phone numbers of a .vcf or .csv backup, recognised by its content. */
export function parseBackup(text: string): BackupParseResult {
  const format: BackupFormat = VCARD_START.test(text) ? 'vcf' : 'csv';
  const values = format === 'vcf' ? vcardNumbers(text) : csvNumbers(text);
  if (!values) return { ok: false, reason: 'unrecognised' };

  const phones = [...new Set(values.flatMap((value) => cleanNumber(value) ?? []))];
  return phones.length > 0 ? { ok: true, format, phones } : { ok: false, reason: 'noPhones' };
}

/**
 * The contacts the backup lacks. When in doubt a contact counts as missing:
 * that costs a duplicate, while the opposite mistake loses the contact.
 */
export function findMissing(
  contacts: readonly Contact[],
  backupPhones: readonly string[],
): Contact[] {
  const present = new Set<string>();
  const national = new Set<string>();

  for (const raw of backupPhones) {
    const number = cleanNumber(raw);
    if (!number) continue;
    if (number.startsWith('+')) present.add(number.slice(1));
    else if (number.startsWith('00')) present.add(number.slice(2));
    else {
      const suffix = number.replace(/^0/, '');
      if (suffix.length >= MIN_SUFFIX) national.add(suffix);
    }
  }

  // The one contact ending in each national number, or null when several do.
  const owners = new Map<string, string | null>();
  for (const { phone } of contacts) {
    const digits = phone.slice(1);
    for (let start = 0; start <= digits.length - MIN_SUFFIX; start++) {
      const suffix = digits.slice(start);
      if (national.has(suffix)) owners.set(suffix, owners.has(suffix) ? null : digits);
    }
  }
  for (const digits of owners.values()) {
    if (digits) present.add(digits);
  }

  return contacts.filter(({ phone }) => !present.has(phone.slice(1)));
}

import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildDirectory } from '../../src/domain/buildContacts';
import { findMissing } from '../../src/domain/backup';
import { createExport, type ExportFormat } from '../../src/exporters/createExport';
import { createRescue } from '../../src/exporters/rescue';
import type { ExportFile } from '../../src/exporters/types';
import { toXlsx } from '../../src/exporters/xlsx';
import { createTranslate } from '../../src/i18n';
import { MAX_BACKUP_BYTES, readBackupFiles } from '../../src/popup/readBackupFiles';
import { snapshotOf } from '../fixtures/whatsapp';

const A = '+96500000001';
const B = '+96500000002';
const C = '+96500000003';

const vcard = (...phones: string[]): string =>
  phones.map((phone) => `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Test\r\nTEL:${phone}\r\nEND:VCARD\r\n`).join('');
const fileOf = (data: string | Uint8Array, name = 'backup.vcf'): File =>
  new File([typeof data === 'string' ? data : new Uint8Array(data)], name);
const zipOf = (entries: Record<string, string>, level: 0 | 6 = 6): Uint8Array =>
  zipSync(Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, strToU8(text)])), { level });

function utf16(text: string, order: 'le' | 'be'): Uint8Array {
  const bytes = new Uint8Array((text.length + 1) * 2);
  const view = new DataView(bytes.buffer);
  [0xfeff, ...Array.from(text, (char) => char.charCodeAt(0))].forEach((unit, i) => view.setUint16(i * 2, unit, order === 'le'));
  return bytes;
}

/** Makes every entry claim this unpacked size. Stored entries only: fflate rejects an impossible deflate ratio first. */
function claimSize(zip: Uint8Array, size: number): Uint8Array {
  const copy = new Uint8Array(zip);
  const view = new DataView(copy.buffer);
  for (let i = 0; i + 4 <= copy.length; i++) {
    if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, size, true);
  }
  return copy;
}

async function phonesOf(...files: File[]): Promise<string[]> {
  const result = await readBackupFiles(files);
  if (!result.ok) throw new Error(`${result.fileName}: ${result.reason}`);
  return result.backup.phones;
}

const reasonFor = async (data: string | Uint8Array, name = 'bad.vcf') => {
  const result = await readBackupFiles([fileOf(data, name)]);
  return result.ok ? 'ok' : result.reason;
};

describe('text encodings', () => {
  const csv = `Name,Phone\r\nتجربة,${A}\r\n`;

  it.each([
    ['UTF-8', strToU8(csv)],
    ['UTF-8 with BOM', strToU8(`\uFEFF${csv}`)],
    ['UTF-16 LE', utf16(csv, 'le')],
    ['UTF-16 BE', utf16(csv, 'be')],
  ])('reads %s', async (_, bytes) => {
    expect(await phonesOf(fileOf(bytes, 'backup.csv'))).toEqual([A]);
  });

  it('reads a windows-1256 file with an Arabic name', async () => {
    const arabicName = [0xc7, 0xce, 0xca, 0xc8, 0xc7, 0xd1];
    const bytes = new Uint8Array([...strToU8('BEGIN:VCARD\r\nFN:'), ...arabicName, ...strToU8(`\r\nTEL:${A}\r\nEND:VCARD\r\n`)]);
    expect(await phonesOf(fileOf(bytes))).toEqual([A]);
  });
});

describe('several files', () => {
  it('unions the parts inside a zip and ignores unrelated entries', async () => {
    const zip = zipOf({
      'contacts/part1.vcf': vcard(A, B),
      'contacts/PART2.VCF': vcard(B, C),
      'notes.txt': 'Phone\n+96511111111',
      'photo.jpg': 'not a contact',
      'other.csv': 'Item,Price\nTea,1',
    });
    expect(await phonesOf(fileOf(zip, 'backup.zip'))).toEqual([A, B, C]);
  });

  it('refuses a zip with a damaged .vcf, but not the extras macOS adds', async () => {
    const read = (extra: string) => readBackupFiles([fileOf(zipOf({ 'a.vcf': vcard(A), [extra]: 'not a card' }), 'phone.zip')]);
    expect(await read('b.vcf')).toEqual({ ok: false, reason: 'unrecognised', fileName: 'phone.zip' });
    expect(await read('__MACOSX/._a.vcf')).toMatchObject({ ok: true });
  });

  it('unions and de-duplicates the chosen files and names them all', async () => {
    const result = await readBackupFiles([fileOf(vcard(A, B), 'one.vcf'), fileOf(`Phone\n${B}\n${C}\n`, 'two.csv')]);
    expect(result).toEqual({ ok: true, backup: { fileNames: ['one.vcf', 'two.csv'], phones: [A, B, C] } });
  });

  it('fails the whole read and names the bad file', async () => {
    const files = [fileOf(vcard(A), 'good.vcf'), fileOf('hello', 'holiday.txt'), fileOf(vcard(B), 'also-good.vcf')];
    expect(await readBackupFiles(files)).toEqual({ ok: false, reason: 'unrecognised', fileName: 'holiday.txt' });
  });
});

describe('problems', () => {
  const corrupt = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6, 7, 8]);

  it.each([
    ['an .xlsx workbook', 'spreadsheet', toXlsx([{ name: 'Sheet', widths: [10], rows: [['Phone'], [A]] }])],
    ['an old .xls', 'spreadsheet', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])],
    ['plain text', 'unrecognised', 'just some words'],
    ['a zip without contact files', 'unrecognised', zipOf({ 'notes.txt': 'hello' })],
    ['a vCard without TEL', 'noPhones', 'BEGIN:VCARD\r\nFN:Test\r\nEND:VCARD\r\n'],
    ['a zipped vCard without TEL', 'noPhones', zipOf({ 'a.vcf': 'BEGIN:VCARD\r\nFN:Test\r\nEND:VCARD\r\n' })],
    ['a corrupt zip', 'unreadable', corrupt],
    ['a cut-off zip', 'unreadable', zipOf({ 'a.vcf': vcard(A) }).slice(0, 40)],
  ])('reports %s as %s', async (_, reason, data) => {
    expect(await reasonFor(data)).toBe(reason);
  });

  it('refuses a file over the size limit', async () => {
    const file = fileOf(vcard(A), 'huge.vcf');
    Object.defineProperty(file, 'size', { value: MAX_BACKUP_BYTES + 1 });
    expect(await readBackupFiles([file])).toEqual({ ok: false, reason: 'tooLarge', fileName: 'huge.vcf' });
  });

  it.each([
    ['one entry', { 'a.vcf': vcard(A) }, MAX_BACKUP_BYTES + 1],
    ['entries together', { 'a.vcf': vcard(A), 'b.vcf': vcard(B) }, MAX_BACKUP_BYTES / 2 + 1],
  ])('refuses a zip that would unpack past the limit: %s', async (_, entries, size) => {
    expect(await reasonFor(claimSize(zipOf(entries, 0), size), 'bomb.zip')).toBe('tooLarge');
  });
});

describe('round trip through our own exports', () => {
  const directory = (count: number) =>
    buildDirectory(snapshotOf(Array.from({ length: count }, (_, i) => ({ id: `${96500000000 + i}@c.us`, name: `Person ${i}` }))));
  const download = ({ data, name }: ExportFile): File => fileOf(data, name);
  const exported = (format: ExportFormat, count: number, vcardSplitSize: number | null) =>
    createExport({ format, baseName: 'contacts', contacts: directory(count).contacts, createSheets: () => [], vcardSplitSize });

  it.each([
    ['one .vcf', 'vcf', 5, null, 'contacts.vcf'],
    ['split .vcf', 'vcf', 5, 2, 'contacts_vcf.zip'],
    ['one .csv', 'csv', 5, null, 'contacts.csv'],
    ['split .csv', 'csv', 3001, null, 'contacts_csv.zip'],
  ] as const)('finds nothing missing from %s', async (_, format, count, split, name) => {
    const file = exported(format, count, split);
    expect(file.name).toBe(name);
    expect(findMissing(directory(count).contacts, await phonesOf(download(file)))).toEqual([]);
  });

  it.each([null, 2])('finds nothing missing from the rescue zip (split: %s)', async (vcardSplitSize) => {
    const all = directory(5);
    const groups = [{ id: '1@g.us', name: 'Test group', unresolvedCount: 0, members: [{ phone: all.contacts[0]!.phone, isAdmin: true }] }];
    const zip = createRescue({
      directory: all, groups, vcardSplitSize, now: new Date(2026, 0, 5), t: createTranslate('en'), locale: 'en',
    });
    expect(findMissing(all.contacts, await phonesOf(download(zip)))).toEqual([]);
  });
});

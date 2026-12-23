import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildDirectory } from '../../src/domain/buildContacts';
import type { Contact } from '../../src/domain/types';
import { createExport, createSample, type ExportFormat } from '../../src/exporters/createExport';
import { toGoogleCsv } from '../../src/exporters/csv';
import { isoDate } from '../../src/exporters/isoDate';
import { toVCard } from '../../src/exporters/vcard';
import { contactsWorkbook, groupsWorkbook, overlapWorkbook, toSheetNames } from '../../src/exporters/workbook';
import { snapshotOf } from '../fixtures/whatsapp';

const people = (count: number): Contact[] =>
  buildDirectory(snapshotOf(Array.from({ length: count }, (_, i) => ({ id: `${96550000000 + i}@c.us`, name: `Person ${i}` })))).contacts;
const named = (name?: string): Contact[] => buildDirectory(snapshotOf([{ id: '96550000001@c.us', name }])).contacts;
const exportAs = (format: ExportFormat, contacts: Contact[], vcardSplitSize: number | null = 500) =>
  createExport({
    format,
    baseName: 'contacts',
    contacts,
    createSheets: () => contactsWorkbook(contacts, [{ name: 'Stranger', isSaved: false }]),
    vcardSplitSize,
  });
const unzip = (data: string | Uint8Array) => {
  if (typeof data === 'string') throw new Error('expected binary data');
  return Object.fromEntries(Object.entries(unzipSync(data)).map(([name, bytes]) => [name, strFromU8(bytes)]));
};
const cards = (text = '') => text.match(/BEGIN:VCARD/g)?.length ?? 0;

it('dates a file by the local day, in an order that sorts', () => {
  expect(isoDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(isoDate(new Date(2026, 11, 23, 23, 59))).toBe('2026-12-23');
});

describe('vCard', () => {
  it('escapes special characters and ends every line with CRLF', () => {
    const card = toVCard(named('Doe; Jane, \\ "X"'));
    expect(card).toBe(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Doe\\; Jane\\, \\\\ "X"\r\nN:;Doe\\; Jane\\, \\\\ "X";;;\r\nTEL;TYPE=CELL:+96550000001\r\nEND:VCARD\r\n',
    );
  });
  it('labels a nameless contact with its number', () => {
    expect(toVCard(named())).toContain('FN:+96550000001\r\n');
  });
  it('splits 501 contacts into two files inside one zip', () => {
    const file = exportAs('vcf', people(501));
    const parts = unzip(file.data);
    expect(file.name).toBe('contacts_vcf.zip');
    expect(Object.keys(parts)).toEqual(['contacts_part1.vcf', 'contacts_part2.vcf']);
    expect(Object.values(parts).map(cards)).toEqual([500, 1]);
  });
  it('stays one file at the limit, or when splitting is off', () => {
    expect(exportAs('vcf', people(500)).name).toBe('contacts.vcf');
    expect(exportAs('vcf', people(501), null).name).toBe('contacts.vcf');
  });
});

describe('tags', () => {
  const tagged = (...tags: string[]) => named('Sara').map((contact) => ({ ...contact, tags }));
  it('become vCard categories, escaped one by one', () => {
    expect(toVCard(tagged('Work', 'A, B'))).toContain('\r\nCATEGORIES:Work,A\\, B\r\nEND:VCARD');
    expect(toVCard(named('Sara'))).not.toContain('CATEGORIES');
  });
  it('become Google labels', () => {
    expect(toGoogleCsv(tagged('Work', '=X'))).toBe('\uFEFFFirst Name,Phone 1 - Label,Phone 1 - Value,Labels\r\n"Sara",Mobile,"+96550000001","Work ::: =X"\r\n');
    expect(toGoogleCsv(tagged('=X'))).toContain('"\'=X"');
  });
  it('add an Excel column only when there are any', () => {
    const headerOf = (contacts: Contact[]) => contactsWorkbook(contacts, [])[0]?.rows[0];
    expect(headerOf(tagged('Work'))).toContain('Tags');
    expect(headerOf(named('Sara'))).not.toContain('Tags');
  });
});

describe('Google CSV', () => {
  it('has a BOM, the Google headers and an unprefixed phone number', () => {
    expect(toGoogleCsv(named('Sara'))).toBe('\uFEFFFirst Name,Phone 1 - Label,Phone 1 - Value\r\n"Sara",Mobile,"+96550000001"\r\n');
  });
  it.each(['=1+1', '+cmd', '-2', '@SUM(A1)'])('disarms the formula %s', (name) => {
    expect(toGoogleCsv(named(name))).toContain(`"'${name}",Mobile,"+96550000001"`);
  });
  it('doubles quotes and keeps commas inside the field', () => {
    expect(toGoogleCsv(named('A "B", C'))).toContain('"A ""B"", C",Mobile');
  });
  it('leaves the name empty when unknown', () => {
    expect(toGoogleCsv(named())).toContain('"",Mobile,"+96550000001"');
  });
  it('splits at the Google import limit', () => {
    expect(Object.keys(unzip(exportAs('csv', people(3001)).data))).toHaveLength(2);
  });
});

describe('Excel', () => {
  const files = unzip(exportAs('xlsx', named('=A & <B>')).data);
  it('writes four sheets', () => {
    expect([...(files['xl/workbook.xml'] ?? '').matchAll(/sheet name="([^"]+)"/g)].map((m) => m[1])).toEqual([
      'All contacts', 'Saved', 'Unsaved', 'No phone number',
    ]);
  });
  it('stores names and numbers as escaped text, never formulas', () => {
    const sheet = files['xl/worksheets/sheet1.xml'] ?? '';
    expect(sheet).toContain('=A &amp; &lt;B&gt;');
    expect(sheet).toContain('+96550000001');
    expect(sheet).not.toContain('<f>');
  });
  it('says which people without a number are saved, and puts those first', () => {
    const unresolved = [{ name: 'Stranger', isSaved: false }, { name: 'Friend', isSaved: true }, { name: 'Other', isSaved: false }];
    expect(contactsWorkbook([], unresolved).at(-1)?.rows).toEqual([['Name', 'Saved'], ['Friend', 'Yes'], ['Stranger', 'No'], ['Other', 'No']]);
  });
  it('keeps people without a number on their own sheet', () => {
    expect(files['xl/worksheets/sheet4.xml']).toContain('Stranger');
    expect(files['xl/worksheets/sheet1.xml']).not.toContain('Stranger');
  });
});

it('JSON round-trips', () => {
  const contacts = people(2);
  expect(JSON.parse(exportAs('json', contacts).data as string)).toEqual(contacts);
});

it('the sample holds five contacts', () => {
  expect(cards(createSample(people(20)).data as string)).toBe(5);
});

describe('group workbooks', () => {
  const [sara, nour] = people(2) as [Contact, Contact];
  const group = {
    id: '1@g.us', name: 'Football', unresolvedCount: 0,
    members: [{ phone: sara.phone, isAdmin: true }, { phone: nour.phone, isAdmin: false }],
  };

  it('gives each group a sheet with roles, limited to the chosen members', () => {
    const [all, football] = groupsWorkbook([group], [sara]);
    expect(all?.rows).toHaveLength(2);
    expect(football).toMatchObject({ name: 'Football', rows: [['Name', 'Phone', 'Role'], [sara.name, sara.phone, 'Admin']] });
  });
  it('lists the groups each person shares', () => {
    const [sheet] = overlapWorkbook([{ phone: sara.phone, name: 'Sara', isSaved: true, groupNames: ['A', '', 'B'] }]);
    expect(sheet?.rows[1]).toEqual(['Sara', sara.phone, '3', 'A, B']);
  });
  it('makes every sheet name valid and unique in Excel', () => {
    const names = toSheetNames(['a/b:c', 'Team', 'team', '', "'x'", 'L'.repeat(40), 'L'.repeat(40), `${'e'.repeat(30)}😀`]);
    expect(names.slice(0, 5)).toEqual(['a b c', 'Team', 'team (2)', 'Group 4', 'x']);
    expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(names.length);
    expect(names.every((name) => name.length <= 31 && name.isWellFormed())).toBe(true);
  });
});

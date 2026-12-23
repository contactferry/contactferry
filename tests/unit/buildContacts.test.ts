import { describe, expect, it } from 'vitest';
import { buildDirectory } from '../../src/domain/buildContacts';
import { formatDiagnostics } from '../../src/domain/diagnostics';
import { assessQuality } from '../../src/domain/quality';
import { filterByScope, searchContacts } from '../../src/domain/selectContacts';
import { sortContacts } from '../../src/domain/sortContacts';
import type { RawContact, RawSnapshot } from '../../src/domain/types';
import { ADDRESS_BOOK_ROW, FULL_SNAPSHOT, OWN_IDS, OWN_ROWS, SAVED_LID_ROW, SAVED_PHONE_ROW, snapshotOf, STRANGER_LID_ROW, SYSTEM_ROWS } from '../fixtures/whatsapp';

const LID = '100000000000001@lid';
const PHONE = '96550000001@c.us';
const build = (rows: RawContact[], rest?: Partial<RawSnapshot>) => buildDirectory(snapshotOf(rows, rest));

describe('resolving a LID to its phone number', () => {
  it.each<[string, RawContact[], Partial<RawSnapshot>?]>([
    ['phoneNumber', [{ id: LID, phoneNumber: PHONE }]],
    ['a phoneNumber object', [{ id: LID, phoneNumber: { user: '96550000001', server: 'c.us' } }]],
    ['an id object', [{ id: { _serialized: LID }, phoneNumber: PHONE }]],
    ['pnForLid', [{ id: LID, pnForLid: PHONE }]],
    ['pn', [{ id: LID, pn: PHONE }]],
    ['the mapping store keyed by id', [{ id: LID }], { lidMappings: [{ id: LID, pn: PHONE }] }],
    ['the mapping store keyed by lid', [{ id: LID }], { lidMappings: [{ id: 'x', lid: LID, phone: PHONE }] }],
    ['a phone row that points at the LID', [{ id: LID }, { id: PHONE, lid: LID }]],
  ])('uses %s', (_, rows, rest) => {
    const { contacts, unresolved } = build(rows, rest);
    expect(contacts.map((c) => c.phone)).toEqual(['+96550000001']);
    expect(unresolved).toEqual([]);
  });

  it('skips a malformed candidate and tries the next one', () => {
    expect(build([{ id: LID, phoneNumber: 'junk', pn: PHONE }]).contacts).toHaveLength(1);
  });

  it('never presents LID digits as a phone number', () => {
    const { contacts, unresolved } = build([STRANGER_LID_ROW, { id: LID, phoneNumber: LID }]);
    expect(contacts).toEqual([]);
    expect(unresolved).toHaveLength(2);
  });
});

describe('merging', () => {
  it.each([[[SAVED_PHONE_ROW, SAVED_LID_ROW]], [[SAVED_LID_ROW, SAVED_PHONE_ROW]]])('joins both rows of one person in either order', (rows) => {
    expect(build(rows).contacts).toEqual([
      { phone: '+96550000001', name: 'Sara Test', savedName: 'Sara Test', businessName: '', pushName: 'sara ✨', isSaved: true, source: 'whatsapp', tags: [] },
    ]);
  });

  it('prefers saved, then business, then push name', () => {
    const names = { id: PHONE, name: 'Saved', verifiedName: 'Business', pushname: 'Push' };
    const nameOf = (row: RawContact) => build([row]).contacts[0]?.name;
    expect(nameOf(names)).toBe('Saved');
    expect(nameOf({ ...names, name: undefined })).toBe('Business');
    expect(nameOf({ id: PHONE, pushname: 'Push' })).toBe('Push');
    expect(nameOf({ id: PHONE })).toBe('');
  });

  it('does not count a push or business name as saved', () => {
    expect(build([{ id: PHONE, verifiedName: 'Shop', pushname: 'Push' }]).contacts[0]?.isSaved).toBe(false);
  });

  it('adds address-book entries and lets them name a known number', () => {
    const { contacts } = build([{ id: PHONE, pushname: 'Push' }], {
      outContacts: [ADDRESS_BOOK_ROW, { id: '96550000001@s.whatsapp.net', fullName: 'From phone' }],
    });
    expect(contacts.map((c) => [c.phone, c.name, c.isSaved, c.source])).toEqual([
      ['+96550000001', 'From phone', true, 'whatsapp'],
      ['+201000000004', 'Nour Test', true, 'addressBook'],
    ]);
  });
});

describe('the whole directory', () => {
  const directory = buildDirectory(FULL_SNAPSHOT);

  it('skips groups, broadcasts, newsletters, bots and rows without an id', () => {
    expect(build([...SYSTEM_ROWS, {}])).toEqual({ contacts: [], unresolved: [], skippedSystem: 5 });
  });
  it('leaves out the account owner under both identifiers', () => {
    expect(build(OWN_ROWS, { ownIds: OWN_IDS })).toEqual({ contacts: [], unresolved: [], skippedSystem: 0 });
  });
  it.each(['+96550000001', '965 5000 0001', '0096550000001', '50000001', '٥٠٠٠٠٠٠١'])('treats a contact saved as its own number (%s) as nameless', (name) => {
    expect(build([{ id: PHONE, name }]).contacts[0]).toMatchObject({ name: '', savedName: name, isSaved: true });
  });
  it.each(['Sara 50000001', '50000002', '001'])('keeps the name %s', (name) => {
    expect(build([{ id: PHONE, name }]).contacts[0]?.name).toBe(name);
  });
  it('filters by scope and searches names and numbers in any digits', () => {
    expect(filterByScope(directory.contacts, 'saved')).toHaveLength(2);
    expect(filterByScope(directory.contacts, 'unsaved').map((c) => c.name)).toEqual(['Khalid']);
    expect(searchContacts(directory.contacts, 'SARA')).toHaveLength(1);
    expect(searchContacts(directory.contacts, '+٩٦٥ ٥٠٠٠')).toHaveLength(1);
    expect(searchContacts(directory.contacts, '+')).toHaveLength(0);
  });
});

describe('sorting', () => {
  const sortedNames = (names: string[], locale: string) =>
    sortContacts(build(names.map((name, i) => ({ id: `9655000010${i}@c.us`, name }))).contacts, locale).map((c) => c.name);

  it('lists saved contacts first', () => {
    expect(sortContacts(buildDirectory(FULL_SNAPSHOT).contacts, 'en').map((c) => c.name)).toEqual(['Nour Test', 'Sara Test', 'Khalid']);
  });
  it('puts names that cannot be read after the ones that can', () => {
    expect(sortedNames(['***', 'Zain', '@', '/Alia', '123'], 'en').slice(0, 2)).toEqual(['/Alia', 'Zain']);
  });
  it.each(['ar', 'en', 'fr'])('sorts Arabic names as a phone book does, with the interface in %s', (locale) => {
    const expected = ['ابتسام', 'أبرار', 'إبراهيم', 'أحمد', 'أسامة', 'بدر'];
    expect(sortedNames([...expected].reverse(), locale)).toEqual(expected);
  });
  it('follows the alphabet of the interface language', () => {
    expect(sortedNames(['Sara', 'سارة'], 'ar')).toEqual(['سارة', 'Sara']);
    expect(sortedNames(['Sara', 'سارة'], 'en')).toEqual(['Sara', 'سارة']);
    expect(sortedNames(['Çelik', 'Cuma'], 'tr')).toEqual(['Cuma', 'Çelik']);
    expect(sortedNames(['Çelik', 'Cuma'], 'en')).toEqual(['Çelik', 'Cuma']);
  });
});

describe('quality gate', () => {
  const verdict = (rows: RawContact[]) => assessQuality(build(rows)).verdict;

  it('blocks an export that would hold names only', () => {
    expect(verdict([{ id: LID, name: 'Name only' }])).toBe('blocked');
    expect(verdict([])).toBe('blocked');
  });
  it('warns when a saved contact has no number', () => {
    expect(verdict([SAVED_PHONE_ROW, { id: '100000000000005@lid', name: 'Lost' }])).toBe('warning');
  });
  it('does not warn about strangers', () => {
    expect(verdict([SAVED_PHONE_ROW, STRANGER_LID_ROW])).toBe('good');
  });
  it('reports every count', () => {
    expect(assessQuality(buildDirectory(FULL_SNAPSHOT))).toEqual({
      withPhone: 3, saved: 2, unsaved: 1, withoutPhone: 1, savedWithoutPhone: 0, skippedSystem: 4, verdict: 'good',
    });
  });
});

it('diagnostics contain structure but no personal data', () => {
  const schema = { databases: [{ name: 'wa-96559999999', stores: [{ name: 'contact', count: 8 }, { name: 'label', count: 0 }] }], contactKeys: ['id', 'name'] };
  const report = formatDiagnostics(schema, assessQuality(buildDirectory(FULL_SNAPSHOT)));
  expect(report).toContain('contact: 8');
  expect(report).toContain('contact keys: id, name');
  expect(report).not.toMatch(/\d{5,}|Sara|Khalid|Nour|Stranger/);
});

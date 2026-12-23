import { describe, expect, it } from 'vitest';
import {
  buildGroups,
  findOverlap,
  selectMembers,
  type Group,
} from '../../src/domain/groups';
import { parseJid, isLidJid } from '../../src/domain/jid';
import { parsePhoneJid } from '../../src/domain/phone';
import type { Contact, Phone, RawGroupMetadata, RawGroupParticipants } from '../../src/domain/types';

const phone = (digits: string): Phone => parsePhoneJid(`${digits}@c.us`)!;

const A = phone('96500000001');
const B = phone('96500000002');
const C = phone('96500000003');
const OWNER = phone('96500000009');

const LIDS: Record<string, Phone> = {
  '100000000000001': A,
  '100000000000002': B,
  '100000000000009': OWNER,
};

const lidA = '100000000000001@lid';
const lidB = '100000000000002@lid';
const lidOwner = '100000000000009@lid';
const lidUnknown = '100000000000777@lid';

const resolve = (id: unknown): Phone | null => {
  const jid = parseJid(id);
  if (!jid) return null;
  return isLidJid(jid) ? (LIDS[jid.user] ?? null) : parsePhoneJid(id);
};

const OWN_IDS = ['96500000009:12@c.us', '100000000000009:12@lid'];

const meta = (id: string, subject: unknown = id): RawGroupMetadata => ({ id, subject });
const row = (
  groupId: string,
  participants: unknown,
  extra: Partial<RawGroupParticipants> = {},
): RawGroupParticipants => ({ groupId, participants, admins: [], superAdmins: null, ...extra });

const build = (participants: RawGroupParticipants[], metadata: RawGroupMetadata[] = [], own = OWN_IDS) =>
  buildGroups(metadata, participants, resolve, own);

const only = (participants: unknown[], extra: Partial<RawGroupParticipants> = {}, own = OWN_IDS): Group =>
  build([row('1@g.us', participants, extra)], [meta('1@g.us')], own)[0]!;

describe('buildGroups', () => {
  it('reads every id shape and joins rows with metadata', () => {
    const [group] = build(
      [row('1@g.us', [lidA, { _serialized: '96500000002@c.us' }, { user: '96500000003', server: 'c.us' }])],
      [meta('1@g.us', '  Fake\u200F\nGroup ')],
    );
    expect(group).toEqual({
      id: '1@g.us',
      name: 'Fake Group',
      members: [
        { phone: A, isAdmin: false },
        { phone: B, isAdmin: false },
        { phone: C, isAdmin: false },
      ],
      unresolvedCount: 0,
    });
  });

  it('marks admins and superAdmins, even when listed by another kind of id', () => {
    const group = only([lidA, lidB, '96500000003@c.us'], {
      admins: ['96500000001@c.us'],
      superAdmins: [lidB],
    });
    expect(group.members.map((m) => m.isAdmin)).toEqual([true, true, false]);
  });

  it('copes with missing admin lists', () => {
    const [group] = build([{ groupId: '1@g.us', participants: [lidA] }]);
    expect(group!.members).toEqual([{ phone: A, isAdmin: false }]);
  });

  it('does not add an admin who is not a participant', () => {
    expect(only([lidA], { admins: [lidB] }).members).toEqual([{ phone: A, isAdmin: false }]);
  });

  it.each([lidOwner, '96500000009@c.us', '100000000000009:3@lid'])('excludes the owner listed as %s', (id) => {
    const group = only([lidA, id]);
    expect(group.members.map((m) => m.phone)).toEqual([A]);
    expect(group.unresolvedCount).toBe(0);
  });

  it('excludes the owner when only one of their ids is known', () => {
    expect(only([lidOwner], {}, ['96500000009:12@c.us']).members).toEqual([]);
    expect(only(['96500000009@c.us'], {}, ['100000000000009:12@lid']).members).toEqual([]);
    const unmapped = only(['100000000000888@lid'], {}, ['100000000000888:12@lid']);
    expect(unmapped.unresolvedCount).toBe(0);
  });

  it('deduplicates by phone and lets admin win', () => {
    const group = only([lidA, '96500000001@c.us', lidA], { admins: ['96500000001@c.us'] });
    expect(group.members).toEqual([{ phone: A, isAdmin: true }]);
  });

  it('only counts unknown numbers, once each, never using lid digits', () => {
    const group = only([lidUnknown, lidUnknown, { _serialized: lidUnknown }, '100000000000778@lid']);
    expect(group.members).toEqual([]);
    expect(group.unresolvedCount).toBe(2);
  });

  it('ignores entries that are not people', () => {
    const group = only([null, 7, 'junk', {}, [], '2@g.us', 'status@broadcast', lidA]);
    expect(group.members).toHaveLength(1);
    expect(group.unresolvedCount).toBe(0);
  });

  it('skips rows without a group id and tolerates bad fields', () => {
    const groups = build(
      [
        {},
        row('96500000001@c.us', [lidA]),
        row('1@g.us', 'not a list', { admins: 5, superAdmins: {} }),
      ],
      [{}, meta('nonsense'), meta('1@g.us', 42), meta('1@g.us', 'Named')],
    );
    expect(groups).toEqual([{ id: '1@g.us', name: 'Named', members: [], unresolvedCount: 0 }]);
  });

  it('keeps groups that have only one of the two rows', () => {
    const groups = build([row('2@g.us', [lidA])], [meta('1@g.us', 'Empty')]);
    expect(groups.map((g) => [g.id, g.name, g.members.length])).toEqual([
      ['2@g.us', '', 1],
      ['1@g.us', 'Empty', 0],
    ]);
  });

  it('drops a group with no name and nobody else in it', () => {
    expect(build([row('1@g.us', []), row('2@g.us', [lidOwner])], [meta('3@g.us', '')])).toEqual([]);
    expect(build([row('1@g.us', [lidUnknown])])).toHaveLength(1);
  });

  it('merges repeated rows for one group', () => {
    const groups = build([row('1@g.us', [lidA]), row('1@g.us', [lidB], { admins: [lidA] })]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.members).toEqual([
      { phone: A, isAdmin: true },
      { phone: B, isAdmin: false },
    ]);
  });

  it('sorts by member count, largest first', () => {
    const groups = build([
      row('1@g.us', [lidA]),
      row('2@g.us', [lidA, lidB, '96500000003@c.us']),
      row('3@g.us', [lidA, lidB]),
    ]);
    expect(groups.map((g) => g.id)).toEqual(['2@g.us', '3@g.us', '1@g.us']);
  });
});

const group = (id: string, ...members: [Phone, boolean?][]): Group => ({
  id,
  name: `name ${id}`,
  members: members.map(([p, isAdmin = false]) => ({ phone: p, isAdmin })),
  unresolvedCount: 0,
});

const GROUPS = [group('x', [C], [B], [A, true]), group('y', [B], [A]), group('z', [B])];

const contact = (p: Phone, name: string, isSaved: boolean): Contact => ({
  phone: p,
  name,
  savedName: isSaved ? name : '',
  businessName: '',
  pushName: isSaved ? '' : name,
  isSaved,
  source: 'whatsapp',
  tags: [],
});

describe('findOverlap', () => {
  const contacts = [contact(A, 'Saved A', true), contact(B, 'Push B', false)];

  it('ranks by shared groups, then phone, and fills in contact details', () => {
    expect(findOverlap(GROUPS, contacts, { minGroups: 1, unsavedOnly: false })).toEqual([
      { phone: B, name: 'Push B', isSaved: false, groupNames: ['name x', 'name y', 'name z'] },
      { phone: A, name: 'Saved A', isSaved: true, groupNames: ['name x', 'name y'] },
      { phone: C, name: '', isSaved: false, groupNames: ['name x'] },
    ]);
  });

  it('breaks ties by phone', () => {
    const entries = findOverlap([group('x', [C], [A])], [], { minGroups: 1, unsavedOnly: false });
    expect(entries.map((e) => e.phone)).toEqual([A, C]);
  });

  it('applies minGroups and unsavedOnly', () => {
    const phones = (minGroups: number, unsavedOnly: boolean) =>
      findOverlap(GROUPS, contacts, { minGroups, unsavedOnly }).map((e) => e.phone);
    expect(phones(2, false)).toEqual([B, A]);
    expect(phones(1, true)).toEqual([B, C]);
    expect(phones(4, false)).toEqual([]);
  });
});

describe('selectMembers', () => {
  it('returns unique phones from all groups', () => {
    expect(selectMembers(GROUPS, { groupIds: null, includeAdmins: true })).toEqual([C, B, A]);
  });

  it('limits to the chosen groups', () => {
    expect(selectMembers(GROUPS, { groupIds: new Set(['z']), includeAdmins: true })).toEqual([B]);
    expect(selectMembers(GROUPS, { groupIds: new Set(), includeAdmins: true })).toEqual([]);
  });

  it('leaves out admin memberships, not people who are also plain members elsewhere', () => {
    expect(selectMembers(GROUPS, { groupIds: new Set(['x']), includeAdmins: false })).toEqual([C, B]);
    expect(selectMembers(GROUPS, { groupIds: null, includeAdmins: false })).toEqual([C, B, A]);
  });
});

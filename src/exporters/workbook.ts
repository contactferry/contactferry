import { toContacts, type Group, type GroupMember, type OverlapEntry } from '../domain/groups';
import { filterByScope } from '../domain/selectContacts';
import type { Contact, Directory, UnresolvedContact } from '../domain/types';
import type { Sheet } from './xlsx';

const MAX_SHEET_NAME = 31;
const NAME_WIDTH = 32;
const PHONE_WIDTH = 20;

/** Excel rejects some characters, long names, and names differing only in case. */
export function toSheetNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name, i) => {
    const base = name.replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').trim() || `Group ${i + 1}`;
    for (let copy = 1; ; copy++) {
      const suffix = copy === 1 ? '' : ` (${copy})`;
      // Cutting an emoji in half would leave invalid text, hence toWellFormed.
      const candidate = base.slice(0, MAX_SHEET_NAME - suffix.length).toWellFormed() + suffix;
      if (used.has(candidate.toLowerCase())) continue;
      used.add(candidate.toLowerCase());
      return candidate;
    }
  });
}

function contactSheet(name: string, contacts: readonly Contact[]): Sheet {
  const hasTags = contacts.some(({ tags }) => tags.length > 0);
  return {
    name,
    widths: [NAME_WIDTH, PHONE_WIDTH, 28, 28, ...(hasTags ? [24] : [])],
    rows: [
      ['Name', 'Phone', 'WhatsApp name', 'Business name', ...(hasTags ? ['Tags'] : [])],
      ...contacts.map((contact) => [
        contact.name, contact.phone, contact.pushName, contact.businessName, ...(hasTags ? [contact.tags.join(', ')] : []),
      ]),
    ],
  };
}

const scopeSheets = (contacts: readonly Contact[]): Sheet[] => [
  contactSheet('All contacts', contacts),
  contactSheet('Saved', filterByScope(contacts, 'saved')),
  contactSheet('Unsaved', filterByScope(contacts, 'unsaved')),
];

/** Saved people first: they are the ones worth adding by hand. */
const unresolvedSheet = (unresolved: readonly UnresolvedContact[]): Sheet => ({
  name: 'No phone number',
  widths: [NAME_WIDTH, 10],
  rows: [
    ['Name', 'Saved'],
    ...unresolved.toSorted((a, b) => Number(b.isSaved) - Number(a.isSaved)).map(({ name, isSaved }) => [name, isSaved ? 'Yes' : 'No']),
  ],
});

export const contactsWorkbook = (contacts: readonly Contact[], unresolved: readonly UnresolvedContact[]): Sheet[] => [
  ...scopeSheets(contacts),
  unresolvedSheet(unresolved),
];

export const missingWorkbook = (contacts: readonly Contact[]): Sheet[] => [contactSheet('Missing contacts', contacts)];

const roleOf = ({ isAdmin }: GroupMember): string => (isAdmin ? 'Admin' : 'Member');

/** Everything in one workbook, with all the groups on a single sheet. */
export function rescueWorkbook({ contacts, unresolved }: Directory, groups: readonly Group[]): Sheet[] {
  const nameByPhone = new Map(contacts.map(({ phone, name }) => [phone, name]));
  const memberRows = groups.flatMap((group) =>
    group.members.map((member) => [group.name || 'Unnamed group', nameByPhone.get(member.phone) ?? '', member.phone, roleOf(member)]),
  );
  return [
    ...scopeSheets(contacts),
    { name: 'Groups', widths: [NAME_WIDTH, NAME_WIDTH, PHONE_WIDTH, 10], rows: [['Group', 'Name', 'Phone', 'Role'], ...memberRows] },
    unresolvedSheet(unresolved),
  ];
}

/** Every chosen person once, then one sheet per group with their role in it. */
export function groupsWorkbook(groups: readonly Group[], members: readonly Contact[]): Sheet[] {
  const chosen = new Set(members.map((member) => member.phone));
  const [summaryName = '', ...groupNames] = toSheetNames(['All members', ...groups.map((group) => group.name)]);

  const groupSheets = groups.map((group, i): Sheet => {
    const listed = group.members.filter((member) => chosen.has(member.phone));
    const contacts = toContacts(listed.map((member) => member.phone), members);
    return {
      name: groupNames[i] ?? '',
      widths: [NAME_WIDTH, PHONE_WIDTH, 10],
      rows: [
        ['Name', 'Phone', 'Role'],
        ...contacts.map((contact, j) => [contact.name, contact.phone, listed[j]?.isAdmin ? 'Admin' : 'Member']),
      ],
    };
  });
  return [contactSheet(summaryName, members), ...groupSheets];
}

export function overlapWorkbook(entries: readonly OverlapEntry[]): Sheet[] {
  return [
    {
      name: 'Shared groups',
      widths: [NAME_WIDTH, PHONE_WIDTH, 10, 60],
      rows: [
        ['Name', 'Phone', 'Groups', 'Group names'],
        ...entries.map(({ name, phone, groupNames }) => [
          name, phone, String(groupNames.length), groupNames.filter(Boolean).join(', '),
        ]),
      ],
    },
  ];
}

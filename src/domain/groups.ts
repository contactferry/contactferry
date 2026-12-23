import { isLidJid, isPhoneJid, parseJid } from './jid';
import { parsePhoneJid } from './phone';
import type { PhoneResolver } from './phoneResolver';
import { cleanText } from './sanitize';
import type { Contact, Phone, RawGroupMetadata, RawGroupParticipants } from './types';

export interface GroupMember {
  phone: Phone;
  isAdmin: boolean;
}

export interface Group {
  id: string;
  name: string;
  members: GroupMember[];
  unresolvedCount: number;
}

export interface OverlapEntry {
  phone: Phone;
  name: string;
  isSaved: boolean;
  groupNames: string[];
}

interface Draft {
  name: string;
  participants: unknown[];
  admins: unknown[];
}

const toList = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

const present = <T>(value: T | null): value is T => value !== null;

function groupId(value: unknown): string | null {
  const jid = parseJid(value);
  return jid?.server === 'g.us' ? `${jid.user}@g.us` : null;
}

/** Identifies a person by their id alone; null for anything that is not a person. */
function personKey(value: unknown): string | null {
  const jid = parseJid(value);
  if (!jid) return null;
  if (isLidJid(jid)) return `${jid.user}@lid`;
  return isPhoneJid(jid) ? `${jid.user}@c.us` : null;
}

/** Metadata and participant rows are stored apart, and either may be missing. */
function collectDrafts(
  metadata: readonly RawGroupMetadata[],
  participants: readonly RawGroupParticipants[],
): Map<string, Draft> {
  const drafts = new Map<string, Draft>();
  const draftFor = (id: string): Draft => {
    let draft = drafts.get(id);
    if (!draft) drafts.set(id, (draft = { name: '', participants: [], admins: [] }));
    return draft;
  };

  for (const row of metadata) {
    const id = groupId(row.id);
    if (id) draftFor(id).name ||= cleanText(row.subject);
  }
  for (const row of participants) {
    const id = groupId(row.groupId);
    if (!id) continue;
    const draft = draftFor(id);
    for (const entry of toList(row.participants)) draft.participants.push(entry);
    for (const entry of [...toList(row.admins), ...toList(row.superAdmins)]) draft.admins.push(entry);
  }
  return drafts;
}

/** One entry per group, without the account owner. Rows with no name and no people are dropped. */
export function buildGroups(
  metadata: readonly RawGroupMetadata[],
  participants: readonly RawGroupParticipants[],
  resolvePhone: PhoneResolver,
  ownIds: readonly string[],
): Group[] {
  const ownKeys = new Set(ownIds.map(personKey).filter(present));
  const ownPhones = new Set([...ownIds.map(parsePhoneJid), ...ownIds.map(resolvePhone)].filter(present));

  const groups = [...collectDrafts(metadata, participants)].map(([id, draft]): Group => {
    // Matched by number too: `admins` may name a person by another kind of id.
    const adminKeys = new Set(draft.admins.map(personKey).filter(present));
    const adminPhones = new Set(draft.admins.map(resolvePhone).filter(present));

    const members = new Map<Phone, boolean>();
    const unresolved = new Set<string>();

    for (const entry of draft.participants) {
      const key = personKey(entry);
      if (!key || ownKeys.has(key)) continue;

      const phone = resolvePhone(entry);
      if (!phone) {
        unresolved.add(key);
      } else if (!ownPhones.has(phone)) {
        const isAdmin = adminKeys.has(key) || adminPhones.has(phone);
        members.set(phone, isAdmin || members.get(phone) === true);
      }
    }

    return {
      id,
      name: draft.name,
      members: [...members].map(([phone, isAdmin]) => ({ phone, isAdmin })),
      unresolvedCount: unresolved.size,
    };
  });

  return groups
    .filter((group) => group.name || group.members.length + group.unresolvedCount > 0)
    .sort((a, b) => b.members.length - a.members.length);
}

/** People who share several groups, most shared first. */
export function findOverlap(
  groups: readonly Group[],
  contacts: readonly Contact[],
  options: { readonly minGroups: number; readonly unsavedOnly: boolean },
): OverlapEntry[] {
  const namesByPhone = new Map<Phone, string[]>();
  for (const group of groups) {
    for (const { phone } of group.members) {
      const names = namesByPhone.get(phone);
      if (names) names.push(group.name);
      else namesByPhone.set(phone, [group.name]);
    }
  }

  const contactByPhone = new Map(contacts.map((contact) => [contact.phone, contact]));
  return [...namesByPhone]
    .map(([phone, groupNames]) => {
      const contact = contactByPhone.get(phone);
      return { phone, name: contact?.name ?? '', isSaved: contact?.isSaved ?? false, groupNames };
    })
    .filter((e) => e.groupNames.length >= options.minGroups && !(options.unsavedOnly && e.isSaved))
    .sort((a, b) => b.groupNames.length - a.groupNames.length || (a.phone < b.phone ? -1 : 1));
}

/** Unique numbers across the chosen groups; `groupIds: null` means every group. */
export function selectMembers(
  groups: readonly Group[],
  options: { readonly groupIds: ReadonlySet<string> | null; readonly includeAdmins: boolean },
): Phone[] {
  const phones = new Set<Phone>();
  for (const group of groups) {
    if (options.groupIds && !options.groupIds.has(group.id)) continue;
    for (const member of group.members) {
      if (options.includeAdmins || !member.isAdmin) phones.add(member.phone);
    }
  }
  return [...phones];
}

/** Members as contacts; a member WhatsApp has no contact row for has no name. */
export function toContacts(phones: readonly Phone[], contacts: readonly Contact[]): Contact[] {
  const known = new Map(contacts.map((contact) => [contact.phone, contact]));
  return phones.map(
    (phone) =>
      known.get(phone) ?? {
        phone,
        name: '',
        savedName: '',
        businessName: '',
        pushName: '',
        isSaved: false,
        source: 'whatsapp',
        tags: [],
      },
  );
}

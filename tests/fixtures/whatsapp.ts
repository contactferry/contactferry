import type { RawContact, RawGroupMetadata, RawGroupParticipants, RawOutContact, RawSnapshot } from '../../src/domain/types';

/** Invented people, in the shapes found in a real `model-storage` database. */
export const SAVED_PHONE_ROW = { id: '96550000001@s.whatsapp.net', name: 'Sara Test', shortName: 'Sara' };
export const SAVED_LID_ROW = {
  id: '100000000000001@lid',
  phoneNumber: '96550000001@c.us',
  name: 'Sara Test',
  pushname: 'sara ✨',
};
export const UNSAVED_PHONE_ROW = { id: '966500000002@s.whatsapp.net', pushname: 'Khalid' };
export const STRANGER_LID_ROW = { id: '100000000000003@lid', pushname: 'Stranger' };
export const OWN_IDS = ['96559999999:12@c.us', '100000000000099:12@lid'];
export const OWN_ROWS = [
  { id: '96559999999@s.whatsapp.net', name: 'Me' },
  { id: '100000000000099@lid', name: 'Me' },
];
export const SYSTEM_ROWS = [
  { id: '120363000000000001@g.us', name: 'A group' },
  { id: 'status@broadcast' },
  { id: '120363000000000002@newsletter' },
  { id: '13135550002@bot' },
];
export const ADDRESS_BOOK_ROW = { id: '201000000004@s.whatsapp.net', fullName: 'Nour Test', firstName: 'Nour' };

export function snapshotOf(contacts: RawContact[], rest: Partial<RawSnapshot> = {}): RawSnapshot {
  return {
    contacts,
    outContacts: [],
    lidMappings: [],
    groupMetadata: [],
    groupParticipants: [],
    ownIds: [],
    schema: { databases: [], contactKeys: [] },
    ...rest,
  };
}

export const CONTACT_ROWS: RawContact[] = [
  SAVED_PHONE_ROW, SAVED_LID_ROW, UNSAVED_PHONE_ROW, STRANGER_LID_ROW, ...OWN_ROWS, ...SYSTEM_ROWS,
];
export const OUT_CONTACT_ROWS: RawOutContact[] = [ADDRESS_BOOK_ROW];
export const FULL_SNAPSHOT = snapshotOf(CONTACT_ROWS, { outContacts: OUT_CONTACT_ROWS, ownIds: OWN_IDS });

const [OWN_LID, SARA_LID, STRANGER_LID] = ['100000000000099@lid', '100000000000001@lid', '100000000000003@lid'];
const KHALID = '966500000002@s.whatsapp.net';
export const GROUP_METADATA_ROWS: RawGroupMetadata[] = [
  { id: '120363000000000001@g.us', subject: 'Football' },
  { id: '120363000000000005@g.us', subject: 'Building 7' },
];
export const GROUP_PARTICIPANT_ROWS: RawGroupParticipants[] = [
  { groupId: '120363000000000001@g.us', participants: [OWN_LID, SARA_LID, KHALID, STRANGER_LID], admins: [SARA_LID], superAdmins: [] },
  { groupId: '120363000000000005@g.us', participants: [OWN_LID, KHALID], admins: [OWN_LID] },
];

/** Every store as WhatsApp lays it out, for seeding a test database. */
export const STORES = {
  contact: { keyPath: 'id', rows: CONTACT_ROWS },
  'out-contact': { keyPath: 'id', rows: OUT_CONTACT_ROWS },
  'group-metadata': { keyPath: 'id', rows: GROUP_METADATA_ROWS },
  participant: { keyPath: 'groupId', rows: GROUP_PARTICIPANT_ROWS },
  message: { keyPath: 'id', rows: [] },
};

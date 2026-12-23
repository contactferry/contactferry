import type { RawSnapshot } from '../domain/types';

export type CollectResult =
  | { ok: true; snapshot: RawSnapshot }
  | { ok: false; reason: 'noDatabase' | 'readFailed' };

/**
 * Runs inside the WhatsApp Web page through `chrome.scripting.executeScript`.
 *
 * Chrome sends this function as source text, so it must stay self-contained:
 * type imports only, with every constant and helper declared inside.
 *
 * It opens databases read-only in effect (read transactions, no upgrades) and
 * copies only the listed fields. Message stores are counted, never read.
 */
export async function collect(): Promise<CollectResult> {
  const DATABASE_NAMES = /model|wa/i;
  const CONTACT_FIELDS = [
    'id', 'lid', 'phoneNumber', 'pnForLid', 'pn',
    'name', 'shortName', 'verifiedName', 'pushname',
  ];
  const OWN_ID_KEYS = ['last-wid-md', 'WALid'];

  type Row = Record<string, unknown>;

  const settle = <T>(request: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

  const openExisting = (name: string): Promise<IDBDatabase> => {
    const request = indexedDB.open(name);
    // Fires only if the database vanished meanwhile: abort instead of creating it.
    request.onupgradeneeded = () => request.transaction?.abort();
    return settle(request);
  };

  const pick = (row: Row, fields: string[]): Row =>
    Object.fromEntries(fields.filter((field) => row[field] != null).map((field) => [field, row[field]]));

  const readRows = async (db: IDBDatabase, store: string): Promise<Row[]> =>
    db.objectStoreNames.contains(store)
      ? settle(db.transaction(store, 'readonly').objectStore(store).getAll())
      : [];

  const countStores = (db: IDBDatabase) =>
    Promise.all(
      [...db.objectStoreNames].map(async (name) => ({
        name,
        count: await settle(db.transaction(name, 'readonly').objectStore(name).count()),
      })),
    );

  const readOwnIds = (): string[] =>
    OWN_ID_KEYS.flatMap((key) => {
      const stored = localStorage.getItem(key);
      return stored ? [stored.replaceAll('"', '')] : [];
    });

  const snapshot: RawSnapshot = {
    contacts: [],
    outContacts: [],
    lidMappings: [],
    groupMetadata: [],
    groupParticipants: [],
    ownIds: readOwnIds(),
    schema: { databases: [], contactKeys: [] },
  };
  const contactKeys = new Set<string>();
  let foundContactStore = false;

  try {
    const names = (await indexedDB.databases()).flatMap(({ name }) => name ?? []);

    for (const name of names.filter((candidate) => DATABASE_NAMES.test(candidate))) {
      const db = await openExisting(name);
      try {
        snapshot.schema.databases.push({ name, stores: await countStores(db) });
        if (!db.objectStoreNames.contains('contact')) continue;
        foundContactStore = true;

        const contacts = await readRows(db, 'contact');
        for (const row of contacts) for (const key of Object.keys(row)) contactKeys.add(key);

        const read = async (store: string, fields: string[]) =>
          (await readRows(db, store)).map((row) => pick(row, fields));
        const outContacts = await read('out-contact', ['id', 'fullName', 'firstName']);
        const lidMappings = await read('lid-pn-mapping', ['id', 'lid', 'pn', 'phoneNumber', 'phone']);
        const groupMetadata = await read('group-metadata', ['id', 'subject']);
        const groupParticipants = await read('participant', ['groupId', 'participants', 'admins', 'superAdmins']);

        snapshot.contacts = snapshot.contacts.concat(contacts.map((row) => pick(row, CONTACT_FIELDS)));
        snapshot.outContacts = snapshot.outContacts.concat(outContacts);
        snapshot.lidMappings = snapshot.lidMappings.concat(lidMappings);
        snapshot.groupMetadata = snapshot.groupMetadata.concat(groupMetadata);
        snapshot.groupParticipants = snapshot.groupParticipants.concat(groupParticipants);
      } finally {
        db.close();
      }
    }
  } catch {
    return { ok: false, reason: 'readFailed' };
  }

  if (!foundContactStore) return { ok: false, reason: 'noDatabase' };
  snapshot.schema.contactKeys = [...contactKeys].sort();
  return { ok: true, snapshot };
}

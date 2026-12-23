import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { collect } from '../../src/collector/collect';
import { buildDirectory } from '../../src/domain/buildContacts';
import { createPhoneResolver } from '../../src/domain/phoneResolver';
import { buildGroups } from '../../src/domain/groups';
import { CONTACT_ROWS, GROUP_METADATA_ROWS, GROUP_PARTICIPANT_ROWS, OUT_CONTACT_ROWS } from '../fixtures/whatsapp';

type Stores = Record<string, object[]>;

function seed(name: string, stores: Stores): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 3);
    request.onupgradeneeded = () => {
      for (const [store, rows] of Object.entries(stores)) {
        const target = request.result.createObjectStore(store, { keyPath: store === 'participant' ? 'groupId' : 'id' });
        for (const row of rows) target.add(row);
      }
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  });
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  const own: Record<string, string> = { 'last-wid-md': '"96559999999:12@c.us"', WALid: '"100000000000099:12@lid"' };
  vi.stubGlobal('localStorage', { getItem: (key: string) => own[key] ?? null });
});

describe('collect', () => {
  it('returns rows that resolve to the expected contacts', async () => {
    await seed('model-storage', { contact: CONTACT_ROWS, 'out-contact': OUT_CONTACT_ROWS });
    const result = await collect();
    if (!result.ok) throw new Error(result.reason);
    expect(buildDirectory(result.snapshot).contacts.map((c) => c.phone)).toEqual(['+96550000001', '+966500000002', '+201000000004']);
  });

  it('returns group rows that resolve through the same numbers', async () => {
    await seed('model-storage', { contact: CONTACT_ROWS, 'group-metadata': GROUP_METADATA_ROWS, participant: GROUP_PARTICIPANT_ROWS });
    const result = await collect();
    if (!result.ok) throw new Error(result.reason);
    const { groupMetadata, groupParticipants, ownIds } = result.snapshot;
    expect(buildGroups(groupMetadata, groupParticipants, createPhoneResolver(result.snapshot), ownIds)).toMatchObject([
      { name: 'Football', unresolvedCount: 1, members: [{ phone: '+96550000001', isAdmin: true }, { phone: '+966500000002', isAdmin: false }] },
      { name: 'Building 7', unresolvedCount: 0, members: [{ phone: '+966500000002', isAdmin: false }] },
    ]);
  });

  it('copies only allowed fields and never message content', async () => {
    await seed('model-storage', {
      contact: [{ id: '96550000001@c.us', name: 'A', textStatusString: 'PRIVATE' }],
      message: [{ id: 'm1', body: 'PRIVATE' }],
    });
    const result = await collect();
    expect(JSON.stringify(result)).not.toContain('PRIVATE');
    expect(result).toMatchObject({
      ok: true,
      snapshot: { schema: { contactKeys: ['id', 'name', 'textStatusString'], databases: [{ stores: [{ name: 'contact', count: 1 }, { name: 'message', count: 1 }] }] } },
    });
  });

  it('creates no database when WhatsApp has none', async () => {
    expect(await collect()).toEqual({ ok: false, reason: 'noDatabase' });
    expect(await indexedDB.databases()).toEqual([]);
  });

  it('leaves the database version unchanged', async () => {
    await seed('model-storage', { contact: [] });
    await collect();
    expect(await indexedDB.databases()).toEqual([{ name: 'model-storage', version: 3 }]);
  });

  it('reports a missing contact store and a read failure', async () => {
    await seed('wawc', { user: [] });
    expect(await collect()).toEqual({ ok: false, reason: 'noDatabase' });
    vi.stubGlobal('indexedDB', { databases: () => Promise.reject(new Error('blocked')) });
    expect(await collect()).toEqual({ ok: false, reason: 'readFailed' });
  });

  it('is self-contained, because Chrome injects its source text', async () => {
    await seed('model-storage', { contact: CONTACT_ROWS });
    const revived = new Function(`return (${collect.toString()})()`) as typeof collect;
    expect(await revived()).toMatchObject({ ok: true });
  });
});

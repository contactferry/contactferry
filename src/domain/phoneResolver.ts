import { isLidJid, parseJid } from './jid';
import { parsePhoneJid } from './phone';
import type { Phone, RawSnapshot } from './types';

/** Finds the phone number behind any person's id, or null when it is not stored. */
export type PhoneResolver = (id: unknown) => Phone | null;

export function lidUser(value: unknown): string | null {
  const jid = parseJid(value);
  return jid && isLidJid(jid) ? jid.user : null;
}

function firstPhone(...candidates: unknown[]): Phone | null {
  for (const candidate of candidates) {
    const phone = parsePhoneJid(candidate);
    if (phone) return phone;
  }
  return null;
}

/**
 * WhatsApp links a LID to its number in several places. Contact rows are
 * indexed first because they are the most reliable; later sources only fill gaps.
 */
export function createPhoneResolver({ contacts, lidMappings }: RawSnapshot): PhoneResolver {
  const phoneByLid = new Map<string, Phone>();
  const link = (lid: string | null, phone: Phone | null) => {
    if (lid && phone && !phoneByLid.has(lid)) phoneByLid.set(lid, phone);
  };

  for (const row of contacts) {
    link(lidUser(row.id), firstPhone(row.phoneNumber, row.pnForLid, row.pn));
  }
  for (const row of lidMappings) {
    link(lidUser(row.lid) ?? lidUser(row.id), firstPhone(row.pn, row.phoneNumber, row.phone));
  }
  for (const row of contacts) {
    link(lidUser(row.lid), parsePhoneJid(row.id));
  }

  return (id) => {
    const lid = lidUser(id);
    return lid ? (phoneByLid.get(lid) ?? null) : parsePhoneJid(id);
  };
}

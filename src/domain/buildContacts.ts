import { isLidJid, isPhoneJid, parseJid } from './jid';
import { parsePhoneJid } from './phone';
import { createPhoneResolver, lidUser } from './phoneResolver';
import { cleanText, hasLetter, toAsciiDigits } from './sanitize';
import type {
  Contact,
  ContactSource,
  Directory,
  Phone,
  RawContact,
  RawSnapshot,
  UnresolvedContact,
} from './types';

interface Names {
  savedName: string;
  businessName: string;
  pushName: string;
}

function readNames(row: RawContact): Names {
  return {
    savedName: cleanText(row.name) || cleanText(row.shortName),
    businessName: cleanText(row.verifiedName),
    pushName: cleanText(row.pushname),
  };
}

const bestName = (names: Names): string =>
  names.savedName || names.businessName || names.pushName;

const MIN_LOCAL_DIGITS = 7;

/** Some people are saved under their own number, which says no more than the number does. */
function isOwnNumber(name: string, phone: Phone): boolean {
  if (hasLetter(name)) return false;
  const digits = toAsciiDigits(name).replace(/\D/g, '').replace(/^0+/, '');
  return digits.length >= MIN_LOCAL_DIGITS && phone.endsWith(digits);
}

/** Collects the rows that describe one person into a single contact. */
class ContactMerger {
  readonly #byPhone = new Map<Phone, Names & { source: ContactSource }>();

  add(phone: Phone, names: Names, source: ContactSource): void {
    const known = this.#byPhone.get(phone);
    if (!known) {
      this.#byPhone.set(phone, { ...names, source });
      return;
    }
    known.savedName ||= names.savedName;
    known.businessName ||= names.businessName;
    known.pushName ||= names.pushName;
  }

  toContacts(): Contact[] {
    return [...this.#byPhone].map(([phone, names]) => {
      const name = bestName(names);
      return { ...names, phone, name: isOwnNumber(name, phone) ? '' : name, isSaved: names.savedName !== '', tags: [] };
    });
  }
}

/** Turns raw WhatsApp rows into one entry per phone number, in no particular order. */
export function buildDirectory(snapshot: RawSnapshot): Directory {
  const resolvePhone = createPhoneResolver(snapshot);
  const ownPhones = new Set(snapshot.ownIds.map(parsePhoneJid));
  const ownLids = new Set(snapshot.ownIds.map(lidUser));

  const merger = new ContactMerger();
  const unresolved: UnresolvedContact[] = [];
  let skippedSystem = 0;

  for (const row of snapshot.contacts) {
    const jid = parseJid(row.id);
    if (!jid || !(isPhoneJid(jid) || isLidJid(jid))) {
      skippedSystem++;
      continue;
    }

    const lid = lidUser(row.id);
    const phone = resolvePhone(row.id);
    if ((lid && ownLids.has(lid)) || (phone && ownPhones.has(phone))) continue;

    const names = readNames(row);
    if (phone) merger.add(phone, names, 'whatsapp');
    else unresolved.push({ name: bestName(names), isSaved: names.savedName !== '' });
  }

  for (const row of snapshot.outContacts) {
    const phone = parsePhoneJid(row.id);
    if (!phone || ownPhones.has(phone)) continue;
    const savedName = cleanText(row.fullName) || cleanText(row.firstName);
    merger.add(phone, { savedName, businessName: '', pushName: '' }, 'addressBook');
  }

  return { contacts: merger.toContacts(), unresolved, skippedSystem };
}

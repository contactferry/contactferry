declare const phoneBrand: unique symbol;

/**
 * An E.164 number such as `+96512345678`.
 * Only `parsePhoneJid` creates one, so the digits of an `@lid` can never be
 * mistaken for a phone number: the compiler rejects a plain string here.
 */
export type Phone = string & { readonly [phoneBrand]: true };

/** Untrusted rows, exactly as WhatsApp Web stores them. */
export interface RawContact {
  id?: unknown;
  lid?: unknown;
  phoneNumber?: unknown;
  pnForLid?: unknown;
  pn?: unknown;
  name?: unknown;
  shortName?: unknown;
  verifiedName?: unknown;
  pushname?: unknown;
}

/** Address-book entries WhatsApp keeps apart from `contact`. */
export interface RawOutContact {
  id?: unknown;
  fullName?: unknown;
  firstName?: unknown;
}

export interface RawLidMapping {
  id?: unknown;
  lid?: unknown;
  pn?: unknown;
  phoneNumber?: unknown;
  phone?: unknown;
}

export interface RawGroupMetadata {
  id?: unknown;
  subject?: unknown;
}

/** Stored apart from the group's metadata; either row may be missing. */
export interface RawGroupParticipants {
  groupId?: unknown;
  participants?: unknown;
  admins?: unknown;
  superAdmins?: unknown;
}

/** Structure only: never holds names, numbers or messages. */
export interface SchemaReport {
  databases: { name: string; stores: { name: string; count: number }[] }[];
  contactKeys: string[];
}

export interface RawSnapshot {
  contacts: RawContact[];
  outContacts: RawOutContact[];
  lidMappings: RawLidMapping[];
  groupMetadata: RawGroupMetadata[];
  groupParticipants: RawGroupParticipants[];
  /** The account owner's own identifiers, excluded from results. */
  ownIds: string[];
  schema: SchemaReport;
}

export type ContactSource = 'whatsapp' | 'addressBook';

export interface Contact {
  phone: Phone;
  /** Best available name, or an empty string when none is known. */
  name: string;
  savedName: string;
  businessName: string;
  pushName: string;
  isSaved: boolean;
  source: ContactSource;
  /** Labels guessed from the name, in the interface language. */
  tags: readonly string[];
}

/** A person whose phone number WhatsApp has not stored on this device. */
export interface UnresolvedContact {
  name: string;
  isSaved: boolean;
}

export interface Directory {
  contacts: Contact[];
  unresolved: UnresolvedContact[];
  skippedSystem: number;
}

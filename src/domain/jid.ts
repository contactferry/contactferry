/** A WhatsApp identifier: `<user>@<server>`. */
export interface Jid {
  user: string;
  server: string;
}

const PHONE_SERVERS = new Set(['c.us', 's.whatsapp.net']);
const LID_SERVERS = new Set(['lid', 'hosted.lid']);

function serialize(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value !== 'object' || value === null) return '';

  const { _serialized, user, server } = value as Record<string, unknown>;
  if (typeof _serialized === 'string') return _serialized;
  if (typeof user === 'string' && typeof server === 'string') return `${user}@${server}`;
  return '';
}

/** Accepts every shape WhatsApp uses for an id and drops the `:device` suffix. */
export function parseJid(value: unknown): Jid | null {
  const text = serialize(value).trim();
  const at = text.lastIndexOf('@');
  if (at <= 0) return null;

  const user = text.slice(0, at).split(':')[0];
  const server = text.slice(at + 1).toLowerCase();
  return user && server ? { user, server } : null;
}

export const isPhoneJid = (jid: Jid): boolean => PHONE_SERVERS.has(jid.server);
export const isLidJid = (jid: Jid): boolean => LID_SERVERS.has(jid.server);

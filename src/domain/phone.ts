import { isPhoneJid, parseJid } from './jid';
import { toAsciiDigits } from './sanitize';
import type { Phone } from './types';

const INTERNATIONAL_DIGITS = /^[1-9]\d{6,14}$/;

/**
 * The only way to obtain a `Phone`. A LID also looks like 7-15 digits, so the
 * server part decides; the digits alone never do.
 */
export function parsePhoneJid(value: unknown): Phone | null {
  const jid = parseJid(value);
  if (!jid || !isPhoneJid(jid)) return null;

  const digits = toAsciiDigits(jid.user);
  return INTERNATIONAL_DIGITS.test(digits) ? (`+${digits}` as Phone) : null;
}

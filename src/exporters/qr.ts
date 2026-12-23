import { create } from 'qrcode';
import type { Contact } from '../domain/types';
import { escapeValue, toVCard } from './vcard';

/** About 40 Arabic or 80 Latin letters. More would make the squares too small to read. */
const MAX_NAME_BYTES = 80;
/** Scanners need this much empty space around the code, in squares. */
const QUIET_ZONE = 4;

export interface QrImage {
  /** Width and height in squares, the empty border included. */
  size: number;
  /** SVG path that covers every dark square. */
  path: string;
}

function shorten(name: string): string {
  const encoder = new TextEncoder();
  let short = '';
  // Whole characters only, so an emoji is never cut in half.
  for (const { segment } of new Intl.Segmenter().segment(name)) {
    if (encoder.encode(escapeValue(short + segment)).length > MAX_NAME_BYTES) break;
    short += segment;
  }
  return short.trim();
}

/** A code that a phone camera reads as one contact. */
export function createContactQr({ name, phone }: Pick<Contact, 'name' | 'phone'>): QrImage {
  // Low correction: a code on a screen is never torn or stained, and larger squares help more.
  const { modules } = create(toVCard([{ name: shorten(name), phone, tags: [] }]), { errorCorrectionLevel: 'L' });

  let path = '';
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) path += `M${column + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
    }
  }
  return { size: modules.size + 2 * QUIET_ZONE, path };
}

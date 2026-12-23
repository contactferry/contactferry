import { create } from 'qrcode';
import { describe, expect, it } from 'vitest';
import { parsePhoneJid } from '../../src/domain/phone';
import { createContactQr } from '../../src/exporters/qr';
import { toVCard } from '../../src/exporters/vcard';

const phone = parsePhoneJid('96550000001@c.us')!;
const squares = (path: string) => new Set([...path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)].map(([, x, y]) => `${x},${y}`));

describe('contact QR code', () => {
  it('holds the same card as the phone file, square by square', () => {
    const { size, path } = createContactQr({ name: 'سارة; Test', phone });
    const { modules } = create(toVCard([{ name: 'سارة; Test', phone, tags: [] }]), { errorCorrectionLevel: 'L' });
    const dark = squares(path);
    expect(size).toBe(modules.size + 8);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inside = Math.min(x, y) >= 4 && Math.max(x, y) < size - 4;
        expect(dark.has(`${x},${y}`), `${x},${y}`).toBe(inside && Boolean(modules.get(y - 4, x - 4)));
      }
    }
  });
  // At 288 pixels wide, this leaves more than 4 pixels for each square.
  it.each(['محمد ', '👩‍👩‍👧', 'Maria ', '张伟', ';'])('keeps the squares large when "%s" repeats', (part) => {
    expect(createContactQr({ name: part.repeat(500), phone }).size).toBeLessThanOrEqual(69);
  });
  it('cuts a long name between characters', () => {
    expect(createContactQr({ name: '👩‍👩‍👧'.repeat(9), phone })).toEqual(createContactQr({ name: '👩‍👩‍👧'.repeat(4), phone }));
  });
  it('labels a nameless contact with its number', () => {
    expect(createContactQr({ name: '', phone })).toEqual(createContactQr({ name: phone, phone }));
  });
});

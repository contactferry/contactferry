import { describe, expect, it } from 'vitest';
import { parseJid } from '../../src/domain/jid';
import { parsePhoneJid } from '../../src/domain/phone';
import { cleanText, toAsciiDigits } from '../../src/domain/sanitize';

describe('cleanText', () => {
  it('removes direction marks and the BOM', () => {
    expect(cleanText('\u202A\u200Eسارة\u202C\u2066\u2069\uFEFF')).toBe('سارة');
  });
  it('turns line breaks and control characters into spaces', () => {
    expect(cleanText(' a\r\nb\tc\u0000d ')).toBe('a b c d');
  });
  it('keeps joined emoji intact', () => {
    expect(cleanText('👨‍👩‍👧')).toBe('👨‍👩‍👧');
  });
  it('returns an empty string for anything but text', () => {
    expect([undefined, null, 5, {}].map(cleanText)).toEqual(['', '', '', '']);
  });
});

describe('toAsciiDigits', () => {
  it('converts Arabic and Persian digits', () => {
    expect(toAsciiDigits('٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789 0123456789');
  });
});

describe('parseJid', () => {
  it.each([
    ['a string', '96550000001@c.us'],
    ['a string with a device', '96550000001:12@c.us'],
    ['_serialized', { _serialized: '96550000001@c.us' }],
    ['user and server', { user: '96550000001', server: 'c.us' }],
  ])('reads %s', (_, value) => {
    expect(parseJid(value)).toEqual({ user: '96550000001', server: 'c.us' });
  });
  it.each([undefined, null, '', 'nobody', '@c.us', 'x@', 42, {}, { user: 1, server: 'c.us' }])('rejects %j', (value) => {
    expect(parseJid(value)).toBeNull();
  });
});

describe('parsePhoneJid', () => {
  it.each(['96550000001@c.us', '96550000001@s.whatsapp.net', '٩٦٥٥٠٠٠٠٠٠١@c.us'])('accepts %s', (value) => {
    expect(parsePhoneJid(value)).toBe('+96550000001');
  });
  it.each([
    ['a LID, although its digits fit E.164', '100000000000001@lid'],
    ['digits with no server, which could be a LID', '96550000001'],
    ['too few digits', '123456@c.us'],
    ['too many digits', '1234567890123456@c.us'],
    ['the WhatsApp system account', '0@c.us'],
    ['a leading zero', '0550000001@c.us'],
  ])('rejects %s', (_, value) => {
    expect(parsePhoneJid(value)).toBeNull();
  });
});

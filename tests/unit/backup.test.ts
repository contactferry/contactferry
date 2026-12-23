import { describe, expect, it } from 'vitest';
import { findMissing, parseBackup } from '../../src/domain/backup';
import { parsePhoneJid } from '../../src/domain/phone';
import type { Contact } from '../../src/domain/types';
import { toGoogleCsv } from '../../src/exporters/csv';
import { toVCard } from '../../src/exporters/vcard';

function contact(digits: string, name = 'Test Person'): Contact {
  const phone = parsePhoneJid(`${digits}@c.us`);
  if (!phone) throw new Error(`bad test number ${digits}`);
  return {
    phone,
    name,
    savedName: name,
    businessName: '',
    pushName: '',
    isSaved: true,
    source: 'whatsapp',
    tags: [],
  };
}

const phonesOf = (text: string): string[] => {
  const result = parseBackup(text);
  if (!result.ok) throw new Error(result.reason);
  return result.phones;
};

const missing = (digits: string[], backup: string[]): string[] =>
  findMissing(digits.map((d) => contact(d)), backup).map((c) => c.phone);

const card = (...lines: string[]): string =>
  ['BEGIN:VCARD', 'VERSION:3.0', 'FN:Test', ...lines, 'END:VCARD', ''].join('\r\n');

describe('parseBackup: vCard', () => {
  it.each(['2.1', '3.0', '4.0'])('reads version %s with LF or CRLF', (version) => {
    const lines = ['BEGIN:VCARD', `VERSION:${version}`, 'TEL;CELL:+965 0000-0001', 'END:VCARD'];
    for (const eol of ['\n', '\r\n']) {
      expect(parseBackup(lines.join(eol))).toEqual({
        ok: true,
        format: 'vcf',
        phones: ['+96500000001'],
      });
    }
  });

  it('unfolds continuation lines', () => {
    expect(phonesOf(card('TEL;TYPE=CELL:+965000', ' 000', '\t02'))).toEqual(['+96500000002']);
  });

  it('reads grouped, lower-case, URI and repeated TEL properties', () => {
    const text = card(
      'item1.TEL;type=pref:00000003',
      'tel;type="voice,home:x":00000004',
      'TEL;VALUE=uri:tel:+965-0000-0005;ext=12',
      'TEL:00000003',
      'X-TEL:11111111',
      'NOTE:TEL:22222222',
    ).toLowerCase();
    expect(phonesOf(text)).toEqual(['00000003', '00000004', '+96500000005']);
  });

  it('decodes quoted-printable values and Arabic digits', () => {
    const text = card('TEL;ENCODING=QUOTED-PRINTABLE:=2B96500000006', 'TEL:٠٠٠٠٠٠٠٧');
    expect(phonesOf(text)).toEqual(['+96500000006', '00000007']);
  });

  it('reports a card without numbers', () => {
    expect(parseBackup(card('TEL:'))).toEqual({ ok: false, reason: 'noPhones' });
  });
});

describe('parseBackup: CSV', () => {
  it('reads Google headers, joined cells and skips type and label columns', () => {
    const text = [
      'Name,Phone 1 - Type,Phone 1 - Value,Phone 2 - Label,Phone 2 - Value',
      'A,111,+96500000001 ::: 00000002,222,00000003',
    ].join('\n');
    expect(parseBackup(text)).toEqual({
      ok: true,
      format: 'csv',
      phones: ['+96500000001', '00000002', '00000003'],
    });
  });

  it('reads Outlook and plain headers', () => {
    const text = 'First Name,Mobile Phone,Home Phone,Business Phone 2,Phone,Mobile,Business Fax\r\n' +
      'A,00000001,00000002,00000003,00000004,00000005,99999999';
    expect(phonesOf(text)).toEqual(['00000001', '00000002', '00000003', '00000004', '00000005']);
  });

  it.each([',', ';'])('handles BOM and quoting with delimiter "%s"', (d) => {
    const text = `\uFEFF"Name"${d}"Notes"${d}Phone\r\n` +
      `"Doe${d} ""J"""${d}"line one\r\nline,two;"${d}"0000 0001"\r\n` +
      `B${d}5" pipe${d}00000002\r\n`;
    expect(phonesOf(text)).toEqual(['00000001', '00000002']);
  });

  it('drops numbers a spreadsheet turned into scientific notation', () => {
    expect(phonesOf('Phone\n9.65001E+10\n00000001')).toEqual(['00000001']);
  });

  it.each(['', 'hello world', 'Name,Email\nA,a@example.com', 'Phone 1 - Type\nMobile'])(
    'does not recognise %j',
    (text) => {
      expect(parseBackup(text)).toEqual({ ok: false, reason: 'unrecognised' });
    },
  );

  it('reports a phone column with no numbers', () => {
    expect(parseBackup('Name,Phone\nA,\nB,n/a')).toEqual({ ok: false, reason: 'noPhones' });
  });
});

describe('findMissing', () => {
  it('matches international forms exactly', () => {
    for (const written of ['+965 9000-0001', '00965 90000001', '(+965) 9000.0001']) {
      expect(missing(['96590000001'], [written])).toEqual([]);
    }
    expect(missing(['96590000001'], ['+90000001', '0090000001'])).toEqual(['+96590000001']);
  });

  it('matches national forms by suffix, ignoring one trunk zero', () => {
    expect(missing(['96590000001'], ['90000001'])).toEqual([]);
    expect(missing(['966500000001'], ['050 000 0001'])).toEqual([]);
    expect(missing(['966500000001'], ['٠٥٠٠٠٠٠٠٠١'])).toEqual([]);
    // Spreadsheets drop the "+" but keep the country code.
    expect(missing(['96590000001'], ['96590000001'])).toEqual([]);
  });

  it('needs at least seven digits, not counting the trunk zero', () => {
    expect(missing(['96590000001'], ['0000001'])).toEqual(['+96590000001']);
    expect(missing(['96590000001'], ['0000001', '000001'])).toEqual(['+96590000001']);
    expect(missing(['96591234567'], ['1234567'])).toEqual([]);
    expect(missing(['96591234567'], ['234567', '0234567'])).toEqual(['+96591234567']);
  });

  it('treats every contact sharing an ambiguous suffix as missing', () => {
    const both = ['96590000001', '97190000001'];
    expect(missing(both, ['90000001'])).toEqual(['+96590000001', '+97190000001']);
    expect(missing(both, ['90000001', '+97190000001'])).toEqual(['+96590000001']);
  });

  it('keeps order and everything when the backup is empty', () => {
    expect(missing(['96590000002', '96590000001'], [])).toEqual(['+96590000002', '+96590000001']);
  });
});

describe('round trip through our own exports', () => {
  const contacts = [
    contact('96590000001', 'Semi; Comma, "Quote"'),
    contact('966500000001', '=formula\nTEL:+11111111'),
    contact('96590000002', ''),
  ];

  it.each([
    ['vcf', toVCard],
    ['csv', toGoogleCsv],
  ] as const)('finds nothing missing from %s', (format, write) => {
    const result = parseBackup(write(contacts));
    expect(result).toEqual({ ok: true, format, phones: contacts.map((c) => c.phone) });
    expect(findMissing(contacts, result.ok ? result.phones : [])).toEqual([]);
  });
});

describe('performance', () => {
  it('compares 10,000 contacts with 10,000 backup numbers in under a second', () => {
    const contacts = Array.from({ length: 10_000 }, (_, i) => contact(`9659${1_000_000 + i}`));
    const backup = contacts.map((c, i) => (i % 2 ? c.phone : c.phone.slice(4)));
    const start = performance.now();
    const result = findMissing(contacts, backup);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(result).toEqual([]);
  });
});

import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildDirectory } from '../../src/domain/buildContacts';
import type { Group } from '../../src/domain/groups';
import type { Contact } from '../../src/domain/types';
import { createRescue, type RescueRequest } from '../../src/exporters/rescue';
import { createTranslate, type Locale } from '../../src/i18n';
import { snapshotOf } from '../fixtures/whatsapp';

const people = (count: number): Contact[] =>
  buildDirectory(snapshotOf(Array.from({ length: count }, (_, i) => ({ id: `${96500000000 + i}@c.us`, name: `Person ${i}` })))).contacts;

const [first, second] = people(2) as [Contact, Contact];
const groupOf = (name: string, members: readonly Contact[], unresolvedCount = 0): Group => ({
  id: '1@g.us',
  name,
  unresolvedCount,
  members: members.map(({ phone }, i) => ({ phone, isAdmin: i === 0 })),
});

interface Options extends Partial<Pick<RescueRequest, 'vcardSplitSize' | 'now' | 'groups' | 'locale'>> {
  contacts?: Contact[];
}

function rescue({ contacts = [first, second], groups = [], vcardSplitSize = null, now = new Date(2026, 0, 5), locale = 'en' }: Options = {}) {
  const file = createRescue({
    directory: { contacts, unresolved: [{ name: 'Hidden Person', isSaved: true }], skippedSystem: 0 },
    groups,
    vcardSplitSize,
    now,
    locale,
    t: createTranslate(locale),
  });
  if (typeof file.data === 'string') throw new Error('expected a zip');
  const bytes = unzipSync(file.data);
  return {
    name: file.name,
    bytes,
    entries: Object.keys(bytes).sort(),
    text: (path: string): string => {
      const entry = bytes[path];
      if (!entry) throw new Error(`missing ${path}`);
      return strFromU8(entry);
    },
    sheets: (): Record<string, string[][]> => {
      const xlsx = unzipSync(bytes['contacts_full.xlsx'] ?? new Uint8Array());
      const xml = (path: string) => strFromU8(xlsx[path] ?? new Uint8Array());
      const names = [...xml('xl/workbook.xml').matchAll(/<sheet name="([^"]+)"/g)].map((match) => match[1] ?? '');
      return Object.fromEntries(
        names.map((name, i) => [
          name,
          [...xml(`xl/worksheets/sheet${i + 1}.xml`).matchAll(/<row>(.*?)<\/row>/g)].map((row) =>
            [...(row[1] ?? '').matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map((cell) => cell[1] ?? ''),
          ),
        ]),
      );
    },
  };
}

describe('the zip', () => {
  it.each([
    [new Date(2026, 0, 5, 23, 59), '2026-01-05'],
    [new Date(2026, 0, 5, 0, 1), '2026-01-05'],
    [new Date(2026, 10, 30, 12), '2026-11-30'],
  ])('is named after the local date of %s', (now, date) => {
    const zip = rescue({ now });
    expect(zip.name).toBe(`Contactferry_Rescue_${date}.zip`);
    expect(zip.text('README.txt')).toContain(`Contactferry ${date}`);
  });

  it('holds one file of each kind for a small directory', () => {
    const zip = rescue({ groups: [groupOf('Test group', [first])] });
    expect(zip.entries).toEqual(['README.txt', 'contacts.vcf', 'contacts_full.xlsx', 'contacts_google.csv', 'groups_report.html']);
    const readme = zip.text('README.txt');
    for (const file of ['contacts.vcf', 'contacts_google.csv', 'contacts_full.xlsx', 'groups_report.html']) {
      expect(readme).toContain(file);
    }
  });

  it('puts split files in folders that the README names', () => {
    const zip = rescue({ contacts: people(3001), vcardSplitSize: 2000 });
    expect(zip.entries).toEqual([
      'README.txt',
      'contacts/contacts_part1.vcf',
      'contacts/contacts_part2.vcf',
      'contacts_full.xlsx',
      'contacts_google/contacts_google_part1.csv',
      'contacts_google/contacts_google_part2.csv',
    ]);
    const t = createTranslate('en');
    const readme = zip.text('README.txt');
    expect(readme).toContain(t('readmeIphone', { file: 'every file in contacts/' }));
    expect(readme).toContain(t('readmeAndroid', { file: 'every file in contacts/' }));
    expect(readme).toContain(t('readmeGoogle', { file: 'every file in contacts_google/' }));
  });

  it('has no report, and no mention of one, without groups', () => {
    const zip = rescue();
    expect(zip.entries).not.toContain('groups_report.html');
    expect(zip.text('README.txt')).not.toContain('groups_report');
  });

  it('writes the Arabic README with a BOM and CRLF line ends', () => {
    const zip = rescue({ locale: 'ar' });
    expect([...(zip.bytes['README.txt'] ?? []).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const readme = zip.text('README.txt');
    expect(readme).toContain(createTranslate('ar')('keepPrivate'));
    expect(readme).toContain('\r\n');
    expect(readme).not.toMatch(/(?<!\r)\n/);
  });
});

describe('the workbook', () => {
  const nameless = people(3)[2]!;
  const sheets = rescue({
    contacts: [first, { ...second, isSaved: false }],
    groups: [groupOf('Test group', [first, second, nameless], 4), groupOf('', [second])],
  }).sheets();

  it('has the five sheets', () => {
    expect(Object.keys(sheets)).toEqual(['All contacts', 'Saved', 'Unsaved', 'Groups', 'No phone number']);
  });

  it('lists every known member with group, name, phone and role, and no hidden ones', () => {
    expect(sheets['Groups']).toEqual([
      ['Group', 'Name', 'Phone', 'Role'],
      ['Test group', first.name, first.phone, 'Admin'],
      ['Test group', second.name, second.phone, 'Member'],
      ['Test group', '', nameless.phone, 'Member'],
      ['Unnamed group', second.name, second.phone, 'Admin'],
    ]);
  });
});

describe('the groups report', () => {
  const report = (groups: Group[], contacts: Contact[] = [first, second], locale: Locale = 'en') =>
    rescue({ groups, contacts, locale }).text('groups_report.html');

  it.each(['<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', 'Tea & <b>Coffee</b>', "' onmouseover='x"])(
    'shows the name %s as text only',
    (hostile) => {
      const html = report([groupOf(hostile, [first])], [{ ...first, name: hostile }]);
      expect(html).not.toContain(hostile);
      expect(html).not.toMatch(/<(script|img|b)\b/i);
      expect(html).not.toMatch(/&(?!(amp|lt|gt|quot|#39);)/);
      const page = new Set(html.match(/<bdi>.*?<\/bdi>/g));
      expect(page.size).toBe(1);
      expect([...page][0]).toMatch(/&(amp|lt|gt|quot|#39);/);
    },
  );

  it.each(['en', 'ar'] as const)('loads and runs nothing (%s)', (locale) => {
    const html = report([groupOf('Test group', [first])], [first], locale);
    expect(html).toMatch(/<meta http-equiv="Content-Security-Policy" content="default-src 'none';[^"]*">/);
    expect(html).not.toMatch(/<script|https?:|<link\b|\bsrc=|\bhref=/i);
  });

  it.each([
    ['en', 'ltr'],
    ['ar', 'rtl'],
  ] as const)('is written in %s, %s', (locale, dir) => {
    expect(report([groupOf('Test group', [first])], [first], locale)).toContain(`<html lang="${locale}" dir="${dir}">`);
  });

  it('counts hidden members without listing them', () => {
    const html = report([groupOf('Test group', [first], 3)]);
    expect(html).toContain('Members: 1 · Hidden numbers: 3');
    expect(html.match(/<tbody>.*<\/tbody>/s)?.[0].match(/<tr>/g)).toHaveLength(1);
    expect(html).not.toContain('Hidden Person');
  });
});

import { describe, expect, it } from 'vitest';
import { countByCountry, detectCountry, filterByRegion } from '../../src/domain/countries';
import type { Contact, Phone } from '../../src/domain/types';

const phone = (value: string) => value as Phone;
const contact = (value: string): Contact => ({
  phone: phone(value),
  name: 'Test Person',
  savedName: 'Test Person',
  businessName: '',
  pushName: '',
  isSaved: true,
  source: 'whatsapp',
  tags: [],
});

describe('detectCountry', () => {
  it.each([
    ['+96500000000', '965', 'KW'],
    ['+966500000000', '966', 'SA'],
    ['+201000000000', '20', 'EG'],
    ['+12125550100', '1', 'US'],
    ['+14165550100', '1', 'CA'],
    ['+18765550100', '1', 'JM'],
    ['+18095550100', '1', 'DO'],
    ['+76000000000', '7', 'KZ'],
    ['+77000000000', '7', 'KZ'],
    ['+79000000000', '7', 'RU'],
    ['+447000000000', '44', 'GB'],
    ['+212600000000', '212', 'MA'],
    ['+262600000000', '262', 'RE'],
    ['+4700000000', '47', 'NO'],
    ['+61400000000', '61', 'AU'],
    ['+358400000000', '358', 'FI'],
    ['+590600000000', '590', 'GP'],
    ['+5999000000', '599', 'CW'],
  ])('%s is +%s %s', (number, callingCode, region) => {
    expect(detectCountry(phone(number))).toEqual({ callingCode, region });
  });

  it.each(['800', '870', '883'])('gives the non-geographic +%s no region', (code) => {
    expect(detectCountry(phone(`+${code}00000000`))).toEqual({ callingCode: code, region: null });
  });

  it.each(['+2800000000', '+9990000000', '+0000000000'])('rejects unassigned %s', (number) => {
    expect(detectCountry(phone(number))).toBeNull();
  });

  it('only returns regions that Intl.DisplayNames can name', () => {
    const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
    for (let prefix = 1; prefix <= 999; prefix++) {
      const region = detectCountry(phone(`+${prefix}0000000`))?.region;
      if (region) expect(names.of(region), region).toBeDefined();
    }
  });
});

const contacts = [
  '+2800000000',
  '+80000000000',
  '+12125550100',
  '+14165550100',
  '+96500000000',
  '+96500000001',
].map(contact);

describe('countByCountry', () => {
  it('sorts by count and merges every unknown country', () => {
    expect(countByCountry(contacts)).toEqual([
      { region: 'KW', callingCode: '965', count: 2 },
      { region: null, callingCode: null, count: 2 },
      { region: 'CA', callingCode: '1', count: 1 },
      { region: 'US', callingCode: '1', count: 1 },
    ]);
  });

  it('handles an empty list', () => {
    expect(countByCountry([])).toEqual([]);
  });
});

describe('filterByRegion', () => {
  it('separates countries that share a calling code', () => {
    expect(filterByRegion(contacts, 'CA').map((c) => c.phone)).toEqual(['+14165550100']);
  });

  it('selects unknown countries with null', () => {
    expect(filterByRegion(contacts, null).map((c) => c.phone)).toEqual(['+2800000000', '+80000000000']);
  });
});

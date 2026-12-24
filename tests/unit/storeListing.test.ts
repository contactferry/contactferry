import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOCALE_NAMES } from '../../src/i18n';

const MAX_NAME = 75;
const MAX_SUMMARY = 132;
/** The store counts more repetitions of a word than this as spam. */
const MAX_MENTIONS = 5;
/** Chrome's own names for these languages. It has no Urdu. */
const CHROME_CODES: Record<string, string | null> = { pt: 'pt_BR', zh: 'zh_CN', ur: null };

const codes = readdirSync('public/_locales');
const FULL_LISTINGS = ['ar', 'en'];
const textBlocks = (file: string) => [...readFileSync(`store/${file}`, 'utf8').matchAll(/```\n([\s\S]+?)```/g)].map((match) => match[1] ?? '');
const brandMentions = (text: string) => text.match(/WhatsApp|واتساب/g)?.length ?? 0;

it('covers every interface language that Chrome supports', () => {
  const expected = Object.keys(LOCALE_NAMES).map((locale) => (locale in CHROME_CODES ? CHROME_CODES[locale] : locale)).filter(Boolean);
  expect([...codes].sort()).toEqual(expected.sort());
});

describe.each(codes)('the name and summary in %s', (code) => {
  const messages = JSON.parse(readFileSync(`public/_locales/${code}/messages.json`, 'utf8'));
  it('fit the store', () => {
    expect(messages.name.message.length).toBeLessThanOrEqual(MAX_NAME);
    expect(messages.description.message.length).toBeLessThanOrEqual(MAX_SUMMARY);
  });
  it('keep WhatsApp out of the name, and in the summary', () => {
    expect(messages.name.message).toMatch(/^Contactferry - /);
    expect(brandMentions(messages.name.message)).toBe(0);
    expect(brandMentions(messages.description.message)).toBe(1);
  });
});

it('has a description for every language, without repeating the brand', () => {
  const listings = readFileSync('store/listings.md', 'utf8');
  for (const code of codes.filter((code) => !FULL_LISTINGS.includes(code))) expect(listings).toContain(`(\`${code}\`)`);
  const texts = ['listing.en.md', 'listing.ar.md', 'listings.md'].flatMap(textBlocks);
  expect(texts).toHaveLength(codes.length);
  for (const text of texts) {
    expect(brandMentions(text), text.slice(0, 40)).toBeGreaterThan(0);
    expect(brandMentions(text), text.slice(0, 40)).toBeLessThanOrEqual(MAX_MENTIONS);
  }
});

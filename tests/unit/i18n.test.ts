import { describe, expect, it } from 'vitest';
import { createTranslate, detectLocale, formatNumber, isLocale, LOCALE_NAMES, regionName, type Locale } from '../../src/i18n';
import { en, type MessageKey } from '../../src/i18n/en';
import { LOCALES_BY_SCRIPT, suggestLocales } from '../../src/popup/languages';

const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];
const KEYS = Object.keys(en) as MessageKey[];
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe.each(LOCALES)('%s', (locale) => {
  const t = createTranslate(locale);
  it('fills every text, with the same placeholders as English', () => {
    for (const key of KEYS) {
      expect(t(key).trim(), key).not.toBe('');
      expect(placeholders(t(key)), key).toEqual(placeholders(en[key]));
    }
  });
  it('leaves names and addresses untranslated', () => {
    const fixed = /Contactferry|WhatsApp Web|Excel|README\.txt|web\.whatsapp\.com|contacts\.google\.com|\.vcf|\.csv|\.zip/g;
    for (const key of KEYS) {
      if (locale === 'ar' && en[key].includes('WhatsApp Web')) continue;
      for (const word of en[key].match(fixed) ?? []) expect(t(key), key).toContain(word);
    }
  });
  it('writes numbers and country names', () => {
    expect(formatNumber(12345, locale)).toMatch(/^12.?345$/u);
    expect(regionName(locale, 'KW')).not.toBe('KW');
  });
});

it('picks a language it has, or English', () => {
  expect(['pt-BR', 'zh-CN', 'ar-KW', 'ja-JP', ''].map(detectLocale)).toEqual(['pt', 'zh', 'ar', 'en', 'en']);
  expect(isLocale('toString')).toBe(false);
});

it('offers every language once', () => {
  expect(LOCALES_BY_SCRIPT.flat().sort()).toEqual([...LOCALES].sort());
});

it('suggests the language in use, then the browser\'s, up to one row', () => {
  expect(suggestLocales('en', ['en-US', 'en'])).toEqual(['en']);
  expect(suggestLocales('zh', ['ar-KW', 'ar', 'ja', 'en-US'])).toEqual(['zh', 'ar', 'en']);
  expect(suggestLocales('de', ['de-CH', 'fr-CH', 'it-CH', 'en'])).toEqual(['de', 'fr', 'it']);
  expect(suggestLocales('en', [])).toEqual(['en']);
});

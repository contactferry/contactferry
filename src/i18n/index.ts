import { ar } from './ar';
import { bn } from './bn';
import { de } from './de';
import { en, type MessageKey, type Messages } from './en';
import { es } from './es';
import { fa } from './fa';
import { fil } from './fil';
import { fr } from './fr';
import { hi } from './hi';
import { id } from './id';
import { it } from './it';
import { ml } from './ml';
import { mr } from './mr';
import { ms } from './ms';
import { nl } from './nl';
import { pt } from './pt';
import { ru } from './ru';
import { sw } from './sw';
import { ta } from './ta';
import { te } from './te';
import { tr } from './tr';
import { ur } from './ur';
import { zh } from './zh';

const LOCALES = {
  ar, bn, de, en, es, fa, fil, fr, hi, id, it, ml, mr, ms, nl, pt, ru, sw, ta, te, tr, ur, zh,
} satisfies Record<string, Messages>;

/** Each in its own script, so people can find theirs whatever is showing. */
export const LOCALE_NAMES: Record<keyof typeof LOCALES, string> = {
  en: 'English',
  ar: 'العربية',
  de: 'Deutsch',
  es: 'Español',
  fil: 'Filipino',
  fr: 'Français',
  id: 'Indonesia',
  it: 'Italiano',
  sw: 'Kiswahili',
  ms: 'Melayu',
  nl: 'Nederlands',
  pt: 'Português',
  tr: 'Türkçe',
  ru: 'Русский',
  ur: 'اردو',
  fa: 'فارسی',
  hi: 'हिन्दी',
  bn: 'বাংলা',
  mr: 'मराठी',
  te: 'తెలుగు',
  ta: 'தமிழ்',
  ml: 'മലയാളം',
  zh: '简体中文',
};
const RTL_LOCALES: ReadonlySet<Locale> = new Set(['ar', 'fa', 'ur']);
const PLACEHOLDER = /\{(\w+)\}/g;

export type Locale = keyof typeof LOCALES;
export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

export const isLocale = (value: unknown): value is Locale => typeof value === 'string' && Object.hasOwn(LOCALES, value);

export const directionOf = (locale: Locale): 'rtl' | 'ltr' => (RTL_LOCALES.has(locale) ? 'rtl' : 'ltr');

/** The interface language for a browser language such as "ar-KW", if there is one. */
export function matchLocale(language: string): Locale | undefined {
  const base = language.split('-')[0];
  return isLocale(base) ? base : undefined;
}

export const detectLocale = (language: string): Locale => matchLocale(language) ?? 'en';

/** Grouped the way each language does it, in Latin digits to match the phone numbers. */
export const formatNumber = (value: number, locale: Locale): string =>
  value.toLocaleString(locale === 'ar' ? 'en' : `${locale}-u-nu-latn`);

/** The browser's own name for a country, such as "Kuwait" or "الكويت". */
export const regionName = (locale: Locale, region: string): string =>
  new Intl.DisplayNames([locale], { type: 'region' }).of(region) ?? region;

/** Keeps a name in one piece when its script runs against the text around it. */
export const isolate = (text: string): string => `\u2068${text}\u2069`;

export function createTranslate(locale: Locale): Translate {
  return (key, values = {}) =>
    LOCALES[locale][key].replace(PLACEHOLDER, (placeholder, name: string) => {
      const value = values[name];
      if (value === undefined) return placeholder;
      return typeof value === 'number' ? formatNumber(value, locale) : value;
    });
}

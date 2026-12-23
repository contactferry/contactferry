import { matchLocale, type Locale } from '../i18n';

/**
 * Every language once. Scripts are kept together, so that people can find theirs
 * whatever language is showing. Not by region: Arabic, English and French each belong to several.
 */
export const LOCALES_BY_SCRIPT: readonly (readonly Locale[])[] = [
  ['de', 'en', 'es', 'fil', 'fr', 'id', 'it', 'sw', 'ms', 'nl', 'pt', 'tr'],
  ['ar', 'fa', 'ur'],
  ['hi', 'mr', 'bn', 'ta', 'te', 'ml'],
  ['ru', 'zh'],
];

/** One row of the language window. */
const MAX_SUGGESTED = 3;

/** The language in use, then the ones the browser is set to, in its order. */
export function suggestLocales(current: Locale, browserLanguages: readonly string[]): Locale[] {
  const known = browserLanguages.map(matchLocale).filter((locale) => locale !== undefined);
  return [...new Set([current, ...known])].slice(0, MAX_SUGGESTED);
}

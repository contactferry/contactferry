import type { Contact } from './types';

export interface TagRule {
  id: string;
  keywords: readonly string[];
  /** Matched without the Arabic prefixes (ال, و, ب, ل) that `keywords` may carry. */
  exact?: readonly string[];
}

const LATIN_MARKS = /[\u0300-\u036F]/g;
const ARABIC_MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;
const WORD_CHAR = '[\\p{L}\\p{N}\\p{M}]';
// Chinese writes no spaces, so a word may sit anywhere in a name.
const HAN = /\p{Script=Han}/u;
const STARTS_WITH_WORD = new RegExp(`^${WORD_CHAR}`, 'u');
const ENDS_WITH_WORD = new RegExp(`${WORD_CHAR}$`, 'u');

// "لل" is how ل and ال are written together.
const ARTICLE_PREFIXES = 'و?(?:ب?ال|لل)';
const ALL_PREFIXES = 'و?(?:ب?ال|لل|ب|ل)|و';
// A lone letter in front of a short word usually makes a different word (ب + عد).
const SHORT_KEYWORD = 3;

const CHILLU: Readonly<Record<string, string>> = { ണ: 'ൺ', ന: 'ൻ', ര: 'ർ', ല: 'ൽ', ള: 'ൾ', ക: 'ൿ' };

function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(LATIN_MARKS, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    // Persian and Urdu keyboards type their own ye and kaf, and join words with an invisible character.
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/\u200C/g, '')
    .replace(/ı/g, 'i')
    // Older phones write these Malayalam letters as a letter, a virama and a joiner.
    .replace(/[ണനരലളക]\u0D4D\u200D/g, (old) => CHILLU[old[0]!]!)
    .replace(/ة/g, 'ه');
}

const escapeRegExp = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

function keywordPattern(keyword: string, allowsPrefixes: boolean): string | null {
  const text = normalize(keyword).trim();
  if (!text) return null;

  let pattern = text.split(/\s+/).map(escapeRegExp).join('[\\s_.-]+');
  if (HAN.test(text)) return pattern;
  if (allowsPrefixes && /^\p{Script=Arabic}/u.test(text)) {
    const prefixes = text.length > SHORT_KEYWORD ? ALL_PREFIXES : ARTICLE_PREFIXES;
    pattern = `(?:${prefixes})?${pattern}`;
  }
  // A keyword ending in punctuation ("د.") is its own boundary.
  const before = STARTS_WITH_WORD.test(text) ? `(?<!${WORD_CHAR})` : '';
  const after = ENDS_WITH_WORD.test(text) ? `(?!${WORD_CHAR})` : '';
  return `${before}${pattern}${after}`;
}

const compiled = new WeakMap<TagRule, RegExp | null>();

function rulePattern(rule: TagRule): RegExp | null {
  let pattern = compiled.get(rule);
  if (pattern === undefined) {
    const parts = [
      ...rule.keywords.map((keyword) => keywordPattern(keyword, true)),
      ...(rule.exact ?? []).map((keyword) => keywordPattern(keyword, false)),
    ].filter((part) => part !== null);
    pattern = parts.length ? new RegExp(parts.join('|'), 'u') : null;
    compiled.set(rule, pattern);
  }
  return pattern;
}

/** Ids of the rules with a keyword appearing as a whole word, in rule order. */
export function assignTags(name: string, rules: readonly TagRule[]): string[] {
  const text = normalize(name);
  return rules.filter((rule) => rulePattern(rule)?.test(text)).map((rule) => rule.id);
}

/** Tags each contact by its name, using rule ids as labels. Two rules may share one. */
export const tagContacts = (contacts: readonly Contact[], rules: readonly TagRule[]): Contact[] =>
  contacts.map((contact) => ({ ...contact, tags: [...new Set(assignTags(contact.name, rules))] }));

export const withoutTags = (contacts: readonly Contact[]): Contact[] => contacts.map((contact) => ({ ...contact, tags: [] }));

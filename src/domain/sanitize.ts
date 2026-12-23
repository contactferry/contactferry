// Direction marks, embeddings, isolates and the BOM. Zero-width joiners are
// kept on purpose: emoji and Persian spelling depend on them.
const INVISIBLE = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const CONTROL = /[\u0000-\u001F\u007F-\u009F\u2028\u2029\uFFFE\uFFFF]+/g;

const ARABIC_INDIC_ZERO = 0x0660;
const PERSIAN_ZERO = 0x06f0;

/** Converts Arabic (٠-٩) and Persian (۰-۹) digits to ASCII. */
export function toAsciiDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - ARABIC_INDIC_ZERO))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - PERSIAN_ZERO));
}

/** Makes an untrusted value safe to show and export as a single line. */
export function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.toWellFormed().replace(INVISIBLE, '').replace(CONTROL, ' ').trim();
}

const LETTER = /\p{L}/u;

export const hasLetter = (text: string): boolean => LETTER.test(text);

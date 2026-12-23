import type { MessageKey } from '../i18n/en';

/** Each theme's colours live in themes.css under `[data-theme]`. */
export const THEMES = ['cards', 'ticket', 'phonebook', 'quiet', 'bold', 'night'] as const;
export type Theme = (typeof THEMES)[number];

/** `auto` follows the device: the cards by day, the night theme in dark mode. */
export const THEME_CHOICES = ['auto', ...THEMES] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

export const THEME_LABELS: Record<ThemeChoice, MessageKey> = {
  auto: 'themeAuto',
  cards: 'themeCards',
  ticket: 'themeTicket',
  phonebook: 'themePhonebook',
  quiet: 'themeQuiet',
  bold: 'themeBold',
  night: 'themeNight',
};

export function resolveTheme(choice: ThemeChoice, isDeviceDark: boolean): Theme {
  if (choice !== 'auto') return choice;
  return isDeviceDark ? 'night' : 'cards';
}

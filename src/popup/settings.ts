import { cleanText } from '../domain/sanitize';
import { TAG_IDS, type TagId } from '../domain/tagKeywords';
import { EXPORT_FORMATS, type ExportFormat } from '../exporters/createExport';
import { detectLocale, isLocale, type Locale } from '../i18n';
import { THEME_CHOICES, type ThemeChoice } from './themes';

export const SPLIT_SIZES = [500, 1000, 2000, null] as const;

export type SplitSize = (typeof SPLIT_SIZES)[number];

export interface OwnTag {
  name: string;
  words: readonly string[];
}

export interface TagSettings {
  /** Off until asked for: labels guessed from names should not reach a phone unnoticed. */
  inFiles: boolean;
  hidden: readonly TagId[];
  own: readonly OwnTag[];
}

/** Preferences: the only thing Contactferry ever stores. */
export interface Settings {
  /** Nothing is read from WhatsApp until this is true. */
  hasAgreed: boolean;
  locale: Locale;
  theme: ThemeChoice;
  format: ExportFormat;
  splitSize: SplitSize;
  tags: TagSettings;
}

const STORAGE_KEY = 'contactferry-settings';

function readStored(): Partial<Record<keyof Settings, unknown>> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return typeof stored === 'object' && stored !== null ? stored : {};
  } catch {
    return {};
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const toList = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

function readTags(stored: unknown): TagSettings {
  const { inFiles, hidden, own } = isRecord(stored) ? stored : {};
  return {
    inFiles: inFiles === true,
    hidden: TAG_IDS.filter((id) => toList(hidden).includes(id)),
    own: toList(own)
      .filter(isRecord)
      .map((tag) => ({ name: cleanText(tag.name), words: toList(tag.words).map(cleanText).filter(Boolean) }))
      .filter((tag) => tag.name && tag.words.length > 0),
  };
}

export function loadSettings(): Settings {
  const stored = readStored();
  return {
    hasAgreed: stored.hasAgreed === true,
    locale: isLocale(stored.locale) ? stored.locale : detectLocale(navigator.language),
    theme: THEME_CHOICES.find((theme) => theme === stored.theme) ?? 'auto',
    format: EXPORT_FORMATS.find((format) => format === stored.format) ?? 'vcf',
    splitSize: SPLIT_SIZES.find((size) => size === stored.splitSize) ?? (stored.splitSize === null ? null : 500),
    tags: readTags(stored.tags),
  };
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

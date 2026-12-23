import { useMemo } from 'react';
import { sortContacts } from '../domain/sortContacts';
import { defaultTagRules, type TagId } from '../domain/tagKeywords';
import { tagContacts } from '../domain/tags';
import type { MessageKey } from '../i18n/en';
import { useSettings } from './SettingsContext';
import type { ExtractedData } from './useExtraction';

export const TAG_LABELS: Record<TagId, MessageKey> = { work: 'tagWork', doctor: 'tagDoctor', delivery: 'tagDelivery', family: 'tagFamily' };

/** The same data with the contacts sorted and tagged, following the language and the settings. */
export function useListedData(data: ExtractedData | null): ExtractedData | null {
  const { settings: { locale, tags }, t } = useSettings();
  const sorted = useMemo(() => sortContacts(data?.directory.contacts ?? [], locale), [data, locale]);
  return useMemo(() => {
    if (!data) return null;
    const rules = [
      ...defaultTagRules(locale).filter(({ id }) => !tags.hidden.includes(id)).map((rule) => ({ ...rule, id: t(TAG_LABELS[rule.id]) })),
      ...tags.own.map(({ name, words }) => ({ id: name, keywords: words })),
    ];
    return { ...data, directory: { ...data.directory, contacts: tagContacts(sorted, rules) } };
  }, [data, sorted, locale, tags, t]);
}

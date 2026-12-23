import { useMemo } from 'react';
import { findOverlap, toContacts, type Group } from '../../domain/groups';
import type { Contact } from '../../domain/types';
import { overlapWorkbook } from '../../exporters/workbook';
import { isolate } from '../../i18n';
import { PeopleTable } from '../components/PeopleTable';
import { SaveBar } from '../components/SaveBar';
import { useSettings } from '../SettingsContext';
import { useKept } from '../useKept';

const MIN_GROUPS = 2;

/** People met in several groups, most shared first: likely worth saving. */
export function SharedView({ groups, contacts }: { groups: readonly Group[]; contacts: readonly Contact[] }) {
  const { settings, t } = useSettings();
  const [unsavedOnly, setUnsavedOnly] = useKept('shared.unsavedOnly', true);

  const everyone = useMemo(() => findOverlap(groups, contacts, { minGroups: MIN_GROUPS, unsavedOnly: false }), [groups, contacts]);
  const entries = useMemo(() => (unsavedOnly ? everyone.filter((entry) => !entry.isSaved) : everyone), [everyone, unsavedOnly]);
  const people = useMemo(() => toContacts(entries.map((entry) => entry.phone), contacts), [entries, contacts]);
  const rows = useMemo(() => {
    const list = new Intl.ListFormat(settings.locale, { type: 'conjunction' });
    return entries.map((entry) => ({ ...entry, note: list.format(entry.groupNames.map((name) => isolate(name || t('unnamedGroup')))) }));
  }, [entries, settings.locale, t]);

  // The filter may be the only reason the list is empty, so say so.
  const empty = everyone.length === 0 ? t('noShared') : (
    <>
      <p>{t('allSharedSaved', { count: everyone.length })}</p>
      <button type="button" className="text-button mt-1" onClick={() => setUnsavedOnly(false)}>{t('showShared')}</button>
    </>
  );

  return (
    <>
      <label className="flex shrink-0 items-center gap-2 px-4 py-3">
        <input type="checkbox" checked={unsavedOnly} onChange={() => setUnsavedOnly(!unsavedOnly)} />
        {t('unsavedOnly')}
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        <PeopleTable key={String(unsavedOnly)} rows={rows} empty={empty} />
      </div>
      <SaveBar baseName="shared_groups" contacts={people} createSheets={() => overlapWorkbook(entries)} />
    </>
  );
}

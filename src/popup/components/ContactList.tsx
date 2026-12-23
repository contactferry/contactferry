import { useLayoutEffect, useMemo, useRef } from 'react';
import type { Contact } from '../../domain/types';
import type { Sheet } from '../../exporters/xlsx';
import { isolate } from '../../i18n';
import { useSettings } from '../SettingsContext';
import { ContactFilters, useContactFilters } from './ContactFilters';
import { PeopleTable } from './PeopleTable';
import { SaveBar } from './SaveBar';

interface ContactListProps {
  baseName: string;
  contacts: readonly Contact[];
  createSheets: (contacts: readonly Contact[]) => Sheet[];
}

/** The filters narrow the export too, so what is listed is what gets saved. */
export function ContactList({ baseName, contacts, createSheets }: ContactListProps) {
  const { t } = useSettings();
  const filters = useContactFilters(baseName, contacts);
  const { shown, listKey } = filters;
  const scroller = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () => shown.map((contact) => ({ ...contact, note: [...(contact.source === 'addressBook' ? [t('phoneBook')] : []), ...contact.tags].map(isolate).join(' · ') })),
    [shown, t],
  );
  // A new result starts from its first row, even when the old one was scrolled.
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [listKey]);

  const empty = (
    <>
      <p>{t('noMatches')}</p>
      <button type="button" className="text-button mt-1" onClick={filters.clear}>{t('clearFilters')}</button>
    </>
  );

  return (
    <>
      <div ref={scroller} className="filtered-list min-h-0 flex-1 overflow-y-auto pb-2">
        <ContactFilters filters={filters} />
        <PeopleTable key={listKey} rows={rows} empty={empty} />
      </div>
      <p aria-live="polite" className="sr-only">{t('optionCount', { name: t('tabContacts'), count: shown.length })}</p>
      <SaveBar baseName={baseName} contacts={shown} createSheets={createSheets} onShowAll={shown.length > 0 && shown.length < contacts.length ? filters.clear : undefined} />
    </>
  );
}

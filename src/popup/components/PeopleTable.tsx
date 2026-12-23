import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useSettings } from '../SettingsContext';
import { Icon } from './Icon';
import { PersonName, PhoneNumber } from './PersonName';
import { QrDialog, type QrPerson } from './QrDialog';

const PAGE_SIZE = 100;

export interface PersonRow extends QrPerson {
  note?: ReactNode;
}

/** Remount with a new `key` when the list changes, to start again from the top. */
export function PeopleTable({ rows, empty }: { rows: readonly PersonRow[]; empty: ReactNode }) {
  const { t } = useSettings();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [current, setCurrent] = useState(0);
  const [person, setPerson] = useState<QrPerson | null>(null);
  const body = useRef<HTMLTableSectionElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const remaining = rows.length - limit;

  // The list is one stop for the Tab key, so Save is not a hundred presses away.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const next = body.current?.querySelectorAll('button')[current + (event.key === 'ArrowDown' ? 1 : -1)];
    next?.focus();
  };
  const showQr = (row: PersonRow) => {
    setPerson(row);
    dialog.current?.showModal();
  };

  if (rows.length === 0) return <div className="text-quiet px-4 py-8">{empty}</div>;
  return (
    <>
      <table className="w-full table-fixed">
        <thead className="sr-only">
          <tr><th scope="col">{t('columnName')}</th><th scope="col">{t('columnPhone')}</th></tr>
        </thead>
        <tbody ref={body} onKeyDown={onKeyDown}>
          {rows.slice(0, limit).map((row, i) => (
            <tr key={row.phone} className="border-line align-top not-first:border-t hover:bg-field">
              <td className="py-1 ps-4 pe-2">
                <button type="button" title={t('qr')} aria-haspopup="dialog" tabIndex={i === current ? 0 : -1} className="person-button" onFocus={() => setCurrent(i)} onClick={() => showQr(row)}>
                  <span className="truncate"><PersonName contact={row} /></span>
                  <Icon name="qr" className="person-button-icon" />
                </button>
                {row.note && <div className="text-quiet text-xs">{row.note}</div>}
              </td>
              <td className="w-40 py-1.5 pe-4 text-end"><PhoneNumber phone={row.phone} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {remaining > 0 && (
        <button type="button" className="text-button mx-4 my-3" onClick={() => setLimit(limit + PAGE_SIZE)}>
          {t('showMore', { count: Math.min(PAGE_SIZE, remaining) })}
        </button>
      )}
      <QrDialog ref={dialog} person={person} />
    </>
  );
}

import type { RefObject } from 'react';
import type { Contact } from '../../domain/types';
import { createContactQr } from '../../exporters/qr';
import { useSettings } from '../SettingsContext';
import { Dialog } from './Dialog';
import { PersonName, PhoneNumber } from './PersonName';

export type QrPerson = Pick<Contact, 'name' | 'phone' | 'isSaved'>;

function QrImage({ person }: { person: QrPerson }) {
  const { t } = useSettings();
  const { size, path } = createContactQr(person);
  // Black on white in every theme: many cameras cannot read a light code on a dark page.
  return (
    <svg role="img" aria-label={t('qr')} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="mx-auto my-2 size-72 rounded-theme bg-white">
      <path d={path} fill="#000" />
    </svg>
  );
}

/** One contact as a code, to save it on a phone without moving a file. */
export function QrDialog({ person, ref }: { person: QrPerson | null; ref: RefObject<HTMLDialogElement | null> }) {
  const { t } = useSettings();
  return (
    <Dialog ref={ref} title={t('qr')}>
      {person && (
        <>
          <p className="text-note text-quiet">{t('qrHint')}</p>
          <QrImage person={person} />
          <p className="mb-3 text-center">
            <span className="block truncate font-semibold"><PersonName contact={person} /></span>
            <PhoneNumber phone={person.phone} />
          </p>
        </>
      )}
    </Dialog>
  );
}

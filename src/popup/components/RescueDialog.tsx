import { useState, type RefObject } from 'react';
import { withoutTags } from '../../domain/tags';
import { createRescue } from '../../exporters/rescue';
import { useSettings } from '../SettingsContext';
import type { ExtractedData } from '../useExtraction';
import { Dialog } from './Dialog';
import { SaveNotice, trySave, type SaveOutcome } from './SaveNotice';

/** Everything in one zip, whatever the filters on the page behind it say. */
export function RescueDialog({ data: { directory, groups }, ref }: { data: ExtractedData; ref: RefObject<HTMLDialogElement | null> }) {
  const { settings, t } = useSettings();
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);

  const save = () => {
    const contacts = settings.tags.inFiles ? directory.contacts : withoutTags(directory.contacts);
    const result = trySave(() =>
      createRescue({ directory: { ...directory, contacts }, groups, vcardSplitSize: settings.splitSize, now: new Date(), t, locale: settings.locale }),
    );
    setOutcome(result.key === 'savedZip' ? { ...result, key: 'savedRescue' } : result);
  };

  return (
    <Dialog
      ref={ref}
      title={t('rescue')}
      onClose={() => setOutcome(null)}
      action={<button type="button" className="primary-button" onClick={save}>{t('rescueSave')}</button>}
    >
      <p className="mt-1">{t('rescueHint')}</p>
      <ul className="my-2 list-disc ps-5">
        <li>{t('rescueContacts', { count: directory.contacts.length })}</li>
        <li>{t('rescueExcel')}</li>
        {groups.length > 0 && <li>{t('rescueReport', { count: groups.length })}</li>}
        <li>{t('rescueReadme')}</li>
      </ul>
      <p className="text-note text-quiet">{t('keepPrivate')}</p>
      <div className="mb-3"><SaveNotice outcome={outcome} /></div>
    </Dialog>
  );
}

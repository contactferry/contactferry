import { download } from '../../exporters/download';
import type { ExportFile } from '../../exporters/types';
import { isolate } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { useSettings } from '../SettingsContext';
import { Notice } from './Notice';

export interface SaveOutcome {
  key: 'saved' | 'savedZip' | 'savedRescue' | 'saveFailed';
  name: string;
}

export function trySave(create: () => ExportFile): SaveOutcome {
  try {
    const file = create();
    download(file);
    return { key: file.name.endsWith('.zip') ? 'savedZip' : 'saved', name: file.name };
  } catch {
    return { key: 'saveFailed', name: '' };
  }
}

interface SaveNoticeProps {
  outcome: SaveOutcome | null;
  /** What to do with the file next. */
  steps?: readonly MessageKey[];
  onClose?: () => void;
}

/** Always on the page, so screen readers announce the message when it arrives. Scrolls when large text leaves it too little room. */
export function SaveNotice({ outcome, steps = [], onClose }: SaveNoticeProps) {
  const { t } = useSettings();
  const isSaved = outcome !== null && outcome.key !== 'saveFailed';
  const name = isolate(outcome?.name ?? '');
  const file = outcome?.key === 'savedZip' ? t('readmeFolder', { folder: name }) : name;
  return (
    <div role="status" className="min-h-0 overflow-y-auto not-empty:mt-2">
      {outcome && (
        <Notice tone={isSaved ? 'good' : 'bad'} onClose={onClose}>
          <p className="font-semibold">{t(outcome.key, { name })}</p>
          {isSaved && <p>{t('savedWhere')}</p>}
          {isSaved && steps.length > 0 && (
            <ul className="mt-1 space-y-1">
              {steps.map((step) => <li key={step}>{t(step, { file })}</li>)}
            </ul>
          )}
        </Notice>
      )}
    </div>
  );
}

import { useMemo, useRef, useState, type DragEvent } from 'react';
import { findMissing } from '../../domain/backup';
import type { Contact } from '../../domain/types';
import { missingWorkbook } from '../../exporters/workbook';
import { isolate } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { ContactList } from '../components/ContactList';
import { Notice } from '../components/Notice';
import { IS_FULL_TAB, openFullTab } from '../fullTab';
import { readBackupFiles, type Backup, type BackupProblem, type BackupReadResult } from '../readBackupFiles';
import { useSettings } from '../SettingsContext';

const PROBLEMS: Record<BackupProblem, MessageKey> = {
  tooLarge: 'backupTooLarge',
  spreadsheet: 'backupSpreadsheet',
  unrecognised: 'backupUnrecognised',
  noPhones: 'backupNoPhones',
  unreadable: 'backupUnreadable',
};

interface BackupViewProps {
  contacts: readonly Contact[];
  backup: Backup | null;
  onBackup: (backup: Backup | null) => void;
}

/** Lists the people in WhatsApp whom an older contacts file lacks. */
export function BackupView({ contacts, backup, onBackup }: BackupViewProps) {
  const { settings, t } = useSettings();
  const picker = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);
  const [problem, setProblem] = useState<Extract<BackupReadResult, { ok: false }> | null>(null);
  const missing = useMemo(() => (backup ? findMissing(contacts, backup.phones) : []), [contacts, backup]);

  const read = async (files: readonly File[]) => {
    if (files.length === 0 || isReading) return;
    setIsReading(true);
    const result = await readBackupFiles(files);
    setIsReading(false);
    setProblem(result.ok ? null : result);
    onBackup(result.ok ? result.backup : null);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    void read([...event.dataTransfer.files]);
  };
  const choose = () => (IS_FULL_TAB ? picker.current?.click() : openFullTab('backup'));

  const fileNames = backup && new Intl.ListFormat(settings.locale, { type: 'conjunction' }).format(backup.fileNames.map(isolate));

  return (
    <div className="flex min-h-0 flex-1 flex-col" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
      <input
        ref={picker}
        type="file"
        multiple
        accept=".vcf,.csv,.zip"
        hidden
        onChange={(event) => {
          void read([...(event.target.files ?? [])]);
          // Lets the same file be chosen again after it was changed.
          event.target.value = '';
        }}
      />
      {backup ? (
        <>
          <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-3">
            <div className="min-w-0">
              <h2 className="font-semibold">{t('backupMissing', { count: missing.length })}</h2>
              <p className="text-note text-quiet break-words">{t('backupRead', { name: fileNames ?? '', count: backup.phones.length })}</p>
            </div>
            <button type="button" className="text-button text-note shrink-0" onClick={choose}>{t('chooseAnother')}</button>
          </div>
          {missing.length > 0
            ? <ContactList baseName="missing_contacts" contacts={missing} createSheets={missingWorkbook} />
            : <div className="px-4 py-3"><Notice tone="good">{t('backupComplete')}</Notice></div>}
        </>
      ) : (
        <div className={`m-4 px-4 py-6 ${IS_FULL_TAB ? 'rounded-theme border-2 border-dashed border-line' : ''}`}>
          <h2 className="text-lg leading-snug font-semibold">{t('backupTitle')}</h2>
          <p className="text-quiet mt-1">{t('backupIntro')}</p>
          <button type="button" className="primary-button my-4" disabled={isReading} onClick={choose}>{t('chooseBackup')}</button>
          <p className="text-note text-quiet">{t(IS_FULL_TAB ? 'backupDrop' : 'backupOpensTab')}</p>
          <div role="alert" className="not-empty:mt-4">
            {problem && <Notice tone="bad">{t(PROBLEMS[problem.reason], { name: isolate(problem.fileName) })}</Notice>}
          </div>
        </div>
      )}
    </div>
  );
}

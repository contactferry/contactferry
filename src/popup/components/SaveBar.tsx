import { useId, useRef, useState } from 'react';
import { withoutTags } from '../../domain/tags';
import type { Contact } from '../../domain/types';
import {
  countParts, createExport, createSample, EXPORT_FORMATS, GOOGLE_IMPORT_LIMIT, SAMPLE_SIZE, type ExportFormat,
} from '../../exporters/createExport';
import { isoDate } from '../../exporters/isoDate';
import type { ExportFile } from '../../exporters/types';
import type { Sheet } from '../../exporters/xlsx';
import type { MessageKey } from '../../i18n/en';
import { SPLIT_SIZES } from '../settings';
import { useSettings } from '../SettingsContext';
import { SaveNotice, trySave, type SaveOutcome } from './SaveNotice';

const FORMAT_LABELS: Record<ExportFormat, MessageKey> = {
  vcf: 'formatVcf',
  csv: 'formatCsv',
  xlsx: 'formatXlsx',
  json: 'formatJson',
};

/** What to do with the file, for the formats that go somewhere else. */
const NEXT_STEPS: Record<ExportFormat, readonly MessageKey[]> = {
  vcf: ['readmeIphone', 'readmeAndroid'],
  csv: ['readmeGoogle'],
  xlsx: [],
  json: [],
};

/** Says what the chosen format will produce, before anything is saved. */
function FormatNote({ format, total }: { format: ExportFormat; total: number }) {
  const { settings, update, t } = useSettings();
  if (format === 'xlsx') return t('formatXlsxHint');
  if (format === 'json') return t('formatJsonHint');

  const parts = countParts(total, format === 'csv' ? GOOGLE_IMPORT_LIMIT : settings.splitSize);
  const summary = parts === 1 ? null : t(format === 'csv' ? 'csvParts' : 'vcfParts', { count: parts });
  const [smallestSplit] = SPLIT_SIZES;
  if (format === 'csv' || total <= smallestSplit) return summary;

  return (
    <span className="flex flex-wrap items-center gap-x-2">
      {summary}
      <select
        aria-label={t('splitLabel')}
        value={settings.splitSize ?? ''}
        onChange={(event) => update({ splitSize: SPLIT_SIZES.find((size) => String(size ?? '') === event.target.value) ?? null })}
        className="field px-2 py-0.5 text-text"
      >
        {SPLIT_SIZES.map((size) => (
          <option key={size ?? 'none'} value={size ?? ''}>{size === null ? t('splitNone') : t('splitOption', { count: size })}</option>
        ))}
      </select>
    </span>
  );
}

interface Outcome extends SaveOutcome {
  /** What was saved, so the message goes away once the list or format changes. */
  contacts: readonly Contact[];
  format: ExportFormat;
}

/** Compares people, not objects: changing the language tags the same people again. */
const samePeople = (a: readonly Contact[], b: readonly Contact[]) =>
  a === b || (a.length === b.length && a.every(({ phone }, index) => phone === b[index]?.phone));

interface SaveBarProps {
  /** What the file is called, before the date. */
  baseName: string;
  contacts: readonly Contact[];
  createSheets: (contacts: readonly Contact[]) => Sheet[];
  /** Given while filters leave people out, so that nobody is left out by mistake. */
  onShowAll?: (() => void) | undefined;
}

export function SaveBar({ baseName, contacts, createSheets, onShowAll }: SaveBarProps) {
  const { settings, update, t } = useSettings();
  const [lastOutcome, setLastOutcome] = useState<Outcome | null>(null);
  const { format } = settings;
  const labelId = useId();
  const saveButton = useRef<HTMLButtonElement>(null);
  const outcome = lastOutcome?.format === format && samePeople(lastOutcome.contacts, contacts) ? lastOutcome : null;

  const forFile = () => (settings.tags.inFiles ? contacts : withoutTags(contacts));
  const save = (create: () => ExportFile) => setLastOutcome({ ...trySave(create), contacts, format });
  const saveAll = () =>
    save(() => {
      const listed = forFile();
      return createExport({ format, baseName: `${baseName}_${isoDate(new Date())}`, contacts: listed, createSheets: () => createSheets(listed), vcardSplitSize: settings.splitSize });
    });

  const closeNotice = () => {
    setLastOutcome(null);
    // The button that was pressed is gone, so keyboard users go on from here.
    saveButton.current?.focus();
  };

  return (
    <footer className="save-bar flex min-h-0 flex-col bg-raised px-4 pt-2 pb-3 shadow-[0_-1px_0_var(--line)]">
      <div className="mb-1 flex min-h-6 items-center justify-between gap-3 text-note">
        <span id={labelId} className="font-semibold">{t('formatLabel')}</span>
        {onShowAll
          ? <button type="button" className="text-button shrink-0" onClick={onShowAll}>{t('clearFilters')}</button>
          : format === 'vcf' && contacts.length > SAMPLE_SIZE && (
            <button type="button" className="text-button shrink-0" onClick={() => save(() => createSample(forFile()))}>{t('sample')}</button>
          )}
      </div>
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-4 gap-1 rounded-theme bg-field p-1">
        {EXPORT_FORMATS.map((option) => (
          <label key={option} className="segment">
            <input type="radio" name="format" className="sr-only" checked={format === option} onChange={() => update({ format: option })} />
            {t(FORMAT_LABELS[option])}
          </label>
        ))}
      </div>
      <div className="text-note text-quiet not-empty:mt-1.5"><FormatNote format={format} total={contacts.length} /></div>
      <button ref={saveButton} type="button" disabled={contacts.length === 0} className="primary-button mt-2 w-full" onClick={saveAll}>
        {t('save', { count: contacts.length })}
      </button>
      <SaveNotice outcome={outcome} steps={NEXT_STEPS[format]} onClose={closeNotice} />
    </footer>
  );
}

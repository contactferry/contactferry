import type { Group } from '../domain/groups';
import type { Directory } from '../domain/types';
import type { Locale, Translate } from '../i18n';
import { createParts, createZip, GOOGLE_IMPORT_LIMIT } from './createExport';
import { createGroupsReport } from './groupsReport';
import { isoDate } from './isoDate';
import type { ExportFile } from './types';
import { rescueWorkbook } from './workbook';
import { toXlsx } from './xlsx';

const BOM = '\uFEFF';
const CRLF = '\r\n';

export interface RescueRequest {
  directory: Directory;
  groups: readonly Group[];
  /** Contacts per .vcf file, or null for a single file. */
  vcardSplitSize: number | null;
  /** The moment of saving, for the file name in local time. */
  now: Date;
  t: Translate;
  locale: Locale;
}

/** A single file keeps its name; parts go in a folder of their own. */
function partFiles(...args: Parameters<typeof createParts>): Record<string, string> {
  const [baseName] = args;
  const parts = createParts(...args);
  const folder = parts.length === 1 ? '' : `${baseName}/`;
  return Object.fromEntries(parts.map(({ name, text }) => [folder + name, text]));
}

/** Everything Contactferry can save, in one zip to keep before changing phones. */
export function createRescue({ directory, groups, vcardSplitSize, now, t, locale }: RescueRequest): ExportFile {
  const date = isoDate(now);
  const vcards = partFiles('contacts', 'vcf', directory.contacts, vcardSplitSize);
  const google = partFiles('contacts_google', 'csv', directory.contacts, GOOGLE_IMPORT_LIMIT);
  const hasGroups = groups.length > 0;
  const where = (files: Record<string, string>, folder: string): string => {
    const [only, ...others] = Object.keys(files);
    return only !== undefined && others.length === 0 ? only : t('readmeFolder', { folder: `${folder}/` });
  };

  const readme = [
    `Contactferry ${date}`,
    '',
    t('readmeIphone', { file: where(vcards, 'contacts') }),
    t('readmeAndroid', { file: where(vcards, 'contacts') }),
    t('readmeGoogle', { file: where(google, 'contacts_google') }),
    t('readmeExcel', { file: 'contacts_full.xlsx' }),
    ...(hasGroups ? [t('readmeReport', { file: 'groups_report.html' })] : []),
    '',
    t('readmeOnce'),
    t('keepPrivate'),
    '',
  ];

  return createZip(`Contactferry_Rescue_${date}.zip`, {
    'README.txt': BOM + readme.join(CRLF),
    ...vcards,
    ...google,
    'contacts_full.xlsx': toXlsx(rescueWorkbook(directory, groups)),
    ...(hasGroups ? { 'groups_report.html': createGroupsReport(groups, directory.contacts, { t, locale, date }) } : {}),
  });
}

import { unzipSync } from 'fflate';
import { parseBackup } from '../domain/backup';

export interface Backup {
  fileNames: string[];
  phones: string[];
}

export type BackupProblem = 'tooLarge' | 'spreadsheet' | 'unrecognised' | 'noPhones' | 'unreadable';

export type BackupReadResult =
  | { ok: true; backup: Backup }
  | { ok: false; reason: BackupProblem; fileName: string };

/** Contact files with photos are big, but not this big. Also caps what a zip may unpack to. */
export const MAX_BACKUP_BYTES = 200 * 1024 * 1024;

const ZIP_START = [0x50, 0x4b, 0x03, 0x04];
const OLD_EXCEL_START = [0xd0, 0xcf, 0x11, 0xe0];
const CONTACT_FILE = /\.(vcf|csv)$/i;
/** Copies macOS adds to a zip, named like the files they describe. */
const MAC_EXTRAS = /^__MACOSX\//;

class BackupError extends Error {
  constructor(readonly reason: BackupProblem) {
    super(reason);
  }
}

const startsWith = (bytes: Uint8Array, start: readonly number[]): boolean => start.every((byte, i) => bytes[i] === byte);

/** UTF-8, UTF-16 with its mark, or the encoding older Arabic Windows programs used. */
export function decodeText(bytes: Uint8Array): string {
  if (startsWith(bytes, [0xff, 0xfe])) return new TextDecoder('utf-16le').decode(bytes);
  if (startsWith(bytes, [0xfe, 0xff])) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1256').decode(bytes);
  }
}

function phonesInText(bytes: Uint8Array): string[] {
  const result = parseBackup(decodeText(bytes));
  if (!result.ok) throw new BackupError(result.reason);
  return result.phones;
}

/** A zip may hold tables of other things, but a damaged .vcf in it is a problem. */
function phonesInZip(bytes: Uint8Array): string[] {
  let isWorkbook = false;
  let unpackedSize = 0;
  const entries = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      isWorkbook ||= name === 'xl/workbook.xml';
      if (!CONTACT_FILE.test(name) || MAC_EXTRAS.test(name)) return false;
      unpackedSize += originalSize;
      if (unpackedSize > MAX_BACKUP_BYTES) throw new BackupError('tooLarge');
      return true;
    },
  });
  if (isWorkbook) throw new BackupError('spreadsheet');

  const results = Object.entries(entries).map(([name, entry]) => {
    const result = parseBackup(decodeText(entry));
    if (!result.ok && result.reason === 'unrecognised' && /\.vcf$/i.test(name)) throw new BackupError('unrecognised');
    return result;
  });
  const phones = results.flatMap((result) => (result.ok ? result.phones : []));
  if (phones.length === 0) throw new BackupError(results.some((result) => !result.ok && result.reason === 'noPhones') ? 'noPhones' : 'unrecognised');
  return phones;
}

async function phonesInFile(file: File): Promise<string[]> {
  if (file.size > MAX_BACKUP_BYTES) throw new BackupError('tooLarge');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (startsWith(bytes, OLD_EXCEL_START)) throw new BackupError('spreadsheet');
  return startsWith(bytes, ZIP_START) ? phonesInZip(bytes) : phonesInText(bytes);
}

/**
 * Reads the numbers of the chosen files, together one backup. One bad file fails
 * them all: skipping it would list its people as missing.
 */
export async function readBackupFiles(files: readonly File[]): Promise<BackupReadResult> {
  const phones = new Set<string>();
  for (const file of files) {
    try {
      for (const phone of await phonesInFile(file)) phones.add(phone);
    } catch (error) {
      return { ok: false, reason: error instanceof BackupError ? error.reason : 'unreadable', fileName: file.name };
    }
  }
  return { ok: true, backup: { fileNames: files.map((file) => file.name), phones: [...phones] } };
}

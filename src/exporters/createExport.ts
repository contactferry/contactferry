import { strToU8, zipSync } from 'fflate';
import type { Contact } from '../domain/types';
import { toGoogleCsv } from './csv';
import { toJson } from './json';
import type { ExportFile } from './types';
import { toVCard } from './vcard';
import { toXlsx, type Sheet } from './xlsx';

export const EXPORT_FORMATS = ['vcf', 'csv', 'xlsx', 'json'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** Google Contacts rejects imports above this size. */
export const GOOGLE_IMPORT_LIMIT = 3000;
export const SAMPLE_SIZE = 5;

const MIME: Record<ExportFormat | 'zip', string> = {
  vcf: 'text/vcard;charset=utf-8',
  csv: 'text/csv;charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  json: 'application/json;charset=utf-8',
  zip: 'application/zip',
};

export interface ExportRequest {
  format: ExportFormat;
  /** File name without its extension. */
  baseName: string;
  contacts: readonly Contact[];
  /** Built only for Excel, whose sheets depend on what is being exported. */
  createSheets: () => Sheet[];
  /** Contacts per .vcf file, or null for a single file. */
  vcardSplitSize: number | null;
}

export function countParts(total: number, size: number | null): number {
  return size === null ? 1 : Math.max(1, Math.ceil(total / size));
}

function chunk<T>(items: readonly T[], size: number | null): (readonly T[])[] {
  const length = size ?? items.length;
  return Array.from({ length: countParts(items.length, size) }, (_, i) => items.slice(i * length, (i + 1) * length));
}

interface TextFile {
  name: string;
  text: string;
}

/** One file, or numbered parts when there are more contacts than `size`. */
export function createParts(baseName: string, format: 'vcf' | 'csv', contacts: readonly Contact[], size: number | null): TextFile[] {
  const write = format === 'vcf' ? toVCard : toGoogleCsv;
  const parts = chunk(contacts, size).map(write);
  return parts.map((text, i) => ({ name: parts.length === 1 ? `${baseName}.${format}` : `${baseName}_part${i + 1}.${format}`, text }));
}

export function createZip(name: string, files: Record<string, string | Uint8Array>): ExportFile {
  const entries = Object.entries(files).map(([path, data]) => [path, typeof data === 'string' ? strToU8(data) : data]);
  return { name, mime: MIME.zip, data: zipSync(Object.fromEntries(entries)) };
}

/** Several parts become a zip, so there is a single download. */
function packParts(baseName: string, format: 'vcf' | 'csv', parts: readonly TextFile[]): ExportFile {
  const [first] = parts;
  if (parts.length === 1 && first) return { name: first.name, mime: MIME[format], data: first.text };
  return createZip(`${baseName}_${format}.zip`, Object.fromEntries(parts.map(({ name, text }) => [name, text])));
}

export function createExport({ format, baseName, contacts, createSheets, vcardSplitSize }: ExportRequest): ExportFile {
  switch (format) {
    case 'vcf':
      return packParts(baseName, format, createParts(baseName, format, contacts, vcardSplitSize));
    case 'csv':
      return packParts(baseName, format, createParts(baseName, format, contacts, GOOGLE_IMPORT_LIMIT));
    case 'xlsx':
      return { name: `${baseName}.xlsx`, mime: MIME.xlsx, data: toXlsx(createSheets()) };
    case 'json':
      return { name: `${baseName}.json`, mime: MIME.json, data: toJson(contacts) };
  }
}

/** A few contacts for checking the import on a phone before the full export. */
export function createSample(contacts: readonly Contact[]): ExportFile {
  return { name: 'contacts_test.vcf', mime: MIME.vcf, data: toVCard(contacts.slice(0, SAMPLE_SIZE)) };
}

import type { ExportFile } from './types';

const RELEASE_AFTER_MS = 60_000;

/** Saves a file from memory. The blob URL never leaves the browser. */
export function download({ name, mime, data }: ExportFile): void {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), RELEASE_AFTER_MS);
}

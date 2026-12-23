export interface ExportFile {
  name: string;
  mime: string;
  data: string | Uint8Array<ArrayBuffer>;
}

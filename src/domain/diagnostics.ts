import type { QualityReport } from './quality';
import type { SchemaReport } from './types';

// Database names can embed an account number.
const redact = (name: string): string => name.replace(/\d{5,}/g, '#');

/** Plain-text report of structure and counts, safe to paste in a public issue. */
export function formatDiagnostics(schema: SchemaReport, quality: QualityReport): string {
  const databases = schema.databases.flatMap(({ name, stores }) => [
    `[${redact(name)}]`,
    ...stores.filter(({ count }) => count > 0).map(({ name: store, count }) => `  ${redact(store)}: ${count}`),
    `  (empty stores: ${stores.filter(({ count }) => count === 0).length})`,
  ]);

  return [
    'Contactferry diagnostics (no names, numbers or messages)',
    `validPhone: ${quality.withPhone}`,
    `unresolvedLid: ${quality.withoutPhone}`,
    `unresolvedSaved: ${quality.savedWithoutPhone}`,
    `skippedSystem: ${quality.skippedSystem}`,
    `contact keys: ${schema.contactKeys.join(', ')}`,
    ...databases,
  ].join('\n');
}

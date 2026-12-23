import type { Group } from '../domain/groups';
import type { Contact } from '../domain/types';
import { directionOf, type Locale, type Translate } from '../i18n';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);

/** Second line of defence after escaping: the page may load and run nothing. */
const POLICY = "default-src 'none'; style-src 'unsafe-inline'";

const STYLE = `
body { max-width: 46rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.5 'Segoe UI', Tahoma, system-ui, sans-serif; color: #10201d; }
h1 { font-size: 1.5rem; }
h2 { margin: 2rem 0 .25rem; font-size: 1.125rem; break-after: avoid; }
p { margin: 0 0 .5rem; color: #50635f; }
table { width: 100%; table-layout: fixed; border-collapse: collapse; }
th:nth-child(2) { width: 12rem; }
th:nth-child(3) { width: 6rem; }
th, td { padding: .35rem .5rem; border-bottom: 1px solid #dbe5e2; text-align: start; overflow-wrap: anywhere; }
tr { break-inside: avoid; }
`;

export interface ReportOptions {
  t: Translate;
  locale: Locale;
  /** Already written as text, for the heading. */
  date: string;
}

/** A page that opens in any browser and prints well. Every name in it is untrusted. */
export function createGroupsReport(groups: readonly Group[], contacts: readonly Contact[], { t, locale, date }: ReportOptions): string {
  const nameByPhone = new Map(contacts.map(({ phone, name }) => [phone, name]));
  const label = (key: Parameters<Translate>[0], values?: Parameters<Translate>[1]) => escapeHtml(t(key, values));

  const sections = groups.map((group) => {
    const rows = group.members.map(({ phone, isAdmin }) => {
      const name = nameByPhone.get(phone);
      return (
        `<tr><td>${name ? `<bdi>${escapeHtml(name)}</bdi>` : label('noName')}</td>` +
        `<td><bdi dir="ltr">${escapeHtml(phone)}</bdi></td><td>${isAdmin ? label('admin') : ''}</td></tr>`
      );
    });
    const hidden = group.unresolvedCount > 0 ? ` · ${label('hiddenMembers', { count: group.unresolvedCount })}` : '';
    return (
      `<section><h2><bdi>${group.name ? escapeHtml(group.name) : label('unnamedGroup')}</bdi></h2>` +
      `<p>${label('reportMembers', { count: group.members.length })}${hidden}</p>` +
      `<table><thead><tr><th>${label('columnName')}</th><th>${label('columnPhone')}</th><th>${label('reportRole')}</th></tr></thead>` +
      `<tbody>${rows.join('')}</tbody></table></section>`
    );
  });

  return (
    `<!doctype html>\n<html lang="${locale}" dir="${directionOf(locale)}"><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}">` +
    `<meta name="viewport" content="width=device-width"><title>${label('reportTitle')}</title><style>${STYLE}</style></head>` +
    `<body><h1>${label('reportTitle')}</h1><p>${escapeHtml(date)}</p>${sections.join('\n')}</body></html>\n`
  );
}

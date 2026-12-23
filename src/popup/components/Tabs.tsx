import type { KeyboardEvent } from 'react';
import type { MessageKey } from '../../i18n/en';
import { useSettings } from '../SettingsContext';

export const VIEWS = ['contacts', 'groups', 'shared', 'backup'] as const;
export type View = (typeof VIEWS)[number];

const LABELS: Record<View, MessageKey> = { contacts: 'tabContacts', groups: 'tabGroups', shared: 'tabShared', backup: 'tabBackup' };
export const PANEL_ID = 'panel';
export const tabId = (view: View): string => `tab-${view}`;

/** Follows the WAI-ARIA tabs pattern: arrow keys move between tabs. */
export function Tabs({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const { t } = useSettings();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const isForward = event.key === (document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    if (!isForward && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = VIEWS[(VIEWS.indexOf(view) + (isForward ? 1 : VIEWS.length - 1)) % VIEWS.length] ?? view;
    onChange(next);
    document.getElementById(tabId(next))?.focus();
  };

  return (
    <div role="tablist" className="tabs" onKeyDown={onKeyDown}>
      {VIEWS.map((option) => (
        <button
          key={option}
          id={tabId(option)}
          type="button"
          role="tab"
          aria-selected={option === view}
          aria-controls={PANEL_ID}
          tabIndex={option === view ? 0 : -1}
          className="tab"
          onClick={() => onChange(option)}
        >
          {t(LABELS[option])}
        </button>
      ))}
    </div>
  );
}

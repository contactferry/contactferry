import type { ReactNode } from 'react';
import { AppHeader } from './components/AppHeader';
import { Consent } from './components/Consent';
import { Hero } from './components/Hero';
import { Notice } from './components/Notice';
import { Problem } from './components/Problem';
import { PANEL_ID, tabId, Tabs, VIEWS, type View } from './components/Tabs';
import { IS_FULL_TAB, REQUESTED_VIEW } from './fullTab';
import type { Backup } from './readBackupFiles';
import { useSettings } from './SettingsContext';
import { useExtraction, type ExtractedData, type Extraction } from './useExtraction';
import { useKept } from './useKept';
import { useListedData } from './useListedData';
import { BackupView } from './views/BackupView';
import { ContactsView } from './views/ContactsView';
import { GroupsView } from './views/GroupsView';
import { SharedView } from './views/SharedView';

function Workspace({ data: { directory, groups } }: { data: ExtractedData }) {
  const [view, setView] = useKept<View>('view', VIEWS.find((option) => option === REQUESTED_VIEW) ?? 'contacts');
  const [backup, setBackup] = useKept<Backup | null>('backup', null);
  return (
    <>
      <Tabs view={view} onChange={setView} />
      <main id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(view)} className="flex min-h-0 flex-1 flex-col">
        {view === 'contacts' && <ContactsView directory={directory} />}
        {view === 'groups' && <GroupsView groups={groups} contacts={directory.contacts} />}
        {view === 'shared' && <SharedView groups={groups} contacts={directory.contacts} />}
        {view === 'backup' && <BackupView contacts={directory.contacts} backup={backup} onBackup={setBackup} />}
      </main>
    </>
  );
}

function Content({ extraction, data, onRefresh }: { extraction: Extraction; data: ExtractedData | null; onRefresh: () => void }) {
  const { t } = useSettings();
  if (extraction.status === 'scanning') {
    return (
      <div role="status">
        <div className="loading-bar" />
        <p className="px-4 py-8 text-center">{t('scanning')}</p>
      </div>
    );
  }
  if (extraction.status === 'failed') return <Problem kind={extraction.reason} onRetry={onRefresh} />;
  if (extraction.quality.verdict === 'blocked') return <Problem kind="blocked" onRetry={onRefresh} />;
  return (
    <>
      <Hero quality={extraction.quality} />
      {extraction.quality.verdict === 'warning' && (
        <div role="alert" className="shrink-0 px-4 pt-2">
          <Notice tone="warn">{t('savedLeftBehind', { count: extraction.quality.savedWithoutPhone })}</Notice>
        </div>
      )}
      {data && <Workspace data={data} />}
    </>
  );
}

function Page({ header, className = '', children }: { header: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`page flex flex-col ${className}`}>
      {header}
      <div className="sheet flex min-h-0 flex-1 flex-col bg-surface">{children}</div>
    </div>
  );
}

/** Reads the contacts as soon as it is shown, so it must only be shown to people who agreed. */
function Reader() {
  const { extraction, refresh } = useExtraction();
  const data = useListedData(extraction.status === 'done' ? extraction : null);
  const isListShown = extraction.status === 'done' && extraction.quality.verdict !== 'blocked';
  const height = IS_FULL_TAB ? 'h-dvh' : 'h-[600px]';

  return (
    <Page header={<AppHeader isScanning={extraction.status === 'scanning'} data={data} onRefresh={refresh} />} className={isListShown ? height : ''}>
      <Content extraction={extraction} data={data} onRefresh={refresh} />
    </Page>
  );
}

export function App() {
  const { settings } = useSettings();
  return settings.hasAgreed ? <Reader /> : <Page header={<AppHeader />}><Consent /></Page>;
}

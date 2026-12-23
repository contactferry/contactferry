import { requestSiteAccess, WHATSAPP_URL, type ExtractionFailure } from '../../collector/runCollector';
import type { MessageKey } from '../../i18n/en';
import { useSettings } from '../SettingsContext';
import { ToneIcon, type Tone } from './Notice';

export type ProblemKind = ExtractionFailure | 'blocked';

/** Only faults carry a tone; the others are ordinary steps before the first read. */
const MESSAGES: Record<ProblemKind, { title: MessageKey; body: MessageKey; tone?: Tone }> = {
  noTab: { title: 'noTabTitle', body: 'noTabBody' },
  noAccess: { title: 'noAccessTitle', body: 'noAccessBody' },
  noDatabase: { title: 'noDatabaseTitle', body: 'noDatabaseBody' },
  readFailed: { title: 'readFailedTitle', body: 'readFailedBody', tone: 'bad' },
  blocked: { title: 'blockedTitle', body: 'blockedBody', tone: 'bad' },
};

const openWhatsApp = () => void chrome.tabs.create({ url: WHATSAPP_URL });

export function Problem({ kind, onRetry }: { kind: ProblemKind; onRetry: () => void }) {
  const { t } = useSettings();
  const { title, body, tone } = MESSAGES[kind];
  const allowAccess = () => void requestSiteAccess().then((isGranted) => isGranted && onRetry());

  const [label, act]: [MessageKey, () => void] =
    kind === 'noTab' ? ['openWhatsApp', openWhatsApp]
    : kind === 'noAccess' ? ['allowAccess', allowAccess]
    : ['refresh', onRetry];

  return (
    <main role="alert" className="px-4 pt-4 pb-6">
      <h2 className="flex items-start gap-2 text-lg leading-snug font-semibold">
        {tone && <span className="mt-0.5"><ToneIcon tone={tone} /></span>}
        {t(title)}
      </h2>
      <p className="text-quiet mt-1 mb-4">{t(body)}</p>
      <button type="button" className="primary-button" onClick={act}>{t(label)}</button>
    </main>
  );
}

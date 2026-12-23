import { useState, type RefObject } from 'react';
import { useSettings } from '../SettingsContext';
import { Dialog } from './Dialog';

export function DiagnosticsDialog({ report, ref }: { report: string; ref: RefObject<HTMLDialogElement | null> }) {
  const { t } = useSettings();
  const [isCopied, setIsCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(report);
    setIsCopied(true);
  };

  return (
    <Dialog
      ref={ref}
      title={t('diagnostics')}
      onClose={() => setIsCopied(false)}
      action={<button type="button" className="primary-button" onClick={() => void copy()}>{t(isCopied ? 'copied' : 'copy')}</button>}
    >
      <p className="text-xs text-quiet">{t('diagnosticsHint')}</p>
      <pre dir="ltr" tabIndex={0} className="field my-3 max-h-64 overflow-auto text-start font-[inherit] text-xs whitespace-pre-wrap">{report}</pre>
    </Dialog>
  );
}

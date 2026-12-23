import { useSettings } from '../SettingsContext';

/** Says what will be read and where it stays, and waits for a yes. The Chrome Web Store requires it. */
export function Consent() {
  const { t, update } = useSettings();
  return (
    <main className="px-4 pt-4 pb-6">
      <h2 className="text-lg leading-snug font-semibold">{t('consentTitle')}</h2>
      <p className="mt-2">{t('consentReads')}</p>
      <p className="mt-2 mb-4">{t('consentStays')}</p>
      <button type="button" className="primary-button" onClick={() => update({ hasAgreed: true })}>{t('consentAgree')}</button>
      <p className="mt-2 text-note text-quiet">{t('consentNotYet')}</p>
    </main>
  );
}

import { useId, useRef } from 'react';
import { LOCALE_NAMES, type Locale } from '../../i18n';
import { LOCALES_BY_SCRIPT, suggestLocales } from '../languages';
import { useSettings } from '../SettingsContext';
import { Dialog } from './Dialog';
import { Flag } from './Flag';
import { Icon } from './Icon';

interface LanguageSectionProps {
  title: string;
  /** Each group starts on a new row. */
  groups: readonly (readonly Locale[])[];
  onChoose: (locale: Locale) => void;
}

function LanguageSection({ title, groups, onChoose }: LanguageSectionProps) {
  const { settings } = useSettings();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="mt-3">
      <h3 id={titleId} className="text-note text-quiet">{title}</h3>
      <div className="-mx-2 space-y-2">
        {groups.filter((group) => group.length > 0).map((group) => (
          <div key={group[0]} className="grid grid-cols-3">
            {group.map((locale) => (
              <button key={locale} type="button" lang={locale} aria-current={locale === settings.locale ? 'true' : undefined} className="language-option" onClick={() => onChoose(locale)}>
                <Flag locale={locale} />
                {LOCALE_NAMES[locale]}
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Every language at once, the likely ones first, so nobody has to scroll or type. */
export function LanguagePicker() {
  const { settings: { locale }, update, t } = useSettings();
  const dialog = useRef<HTMLDialogElement>(null);
  const suggested = suggestLocales(locale, navigator.languages);
  const others = LOCALES_BY_SCRIPT.map((group) => group.filter((option) => !suggested.includes(option)));

  const open = () => {
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>('[aria-current]')?.focus();
  };
  const choose = (option: Locale) => {
    update({ locale: option });
    dialog.current?.close();
  };

  return (
    <>
      <button type="button" className="header-button language-button" aria-haspopup="dialog" aria-label={`${t('language')}: ${LOCALE_NAMES[locale]}`} onClick={open}>
        <Flag locale={locale} />
        {LOCALE_NAMES[locale]}
        <Icon name="chevron" className="size-4" />
      </button>
      <Dialog ref={dialog} title={t('language')}>
        <LanguageSection title={t('suggestedLanguages')} groups={[suggested]} onChoose={choose} />
        <LanguageSection title={t('otherLanguages')} groups={others} onChoose={choose} />
        <div className="h-3" />
      </Dialog>
    </>
  );
}

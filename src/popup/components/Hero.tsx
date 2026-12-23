import { useState } from 'react';
import type { QualityReport } from '../../domain/quality';
import { formatNumber } from '../../i18n';
import { useSettings } from '../SettingsContext';
import { CardsScene } from './CardsScene';

const NOTE_ID = 'no-number-note';

/** Says in words what each number means, so neither can pass for progress. */
export function Hero({ quality }: { quality: QualityReport }) {
  const { settings, theme, t } = useSettings();
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const hasScene = theme === 'cards';
  const countClass = 'block text-count leading-8 font-semibold tabular-nums';

  return (
    <section className="hero shrink-0 bg-hero">
      <div className={`hero-counts relative grid text-center ${quality.withoutPhone > 0 ? 'grid-cols-2' : ''} ${hasScene ? 'aspect-[420/108] content-start px-[12.8%] pt-[3%]' : 'py-2.5'}`}>
        {hasScene && <CardsScene />}
        <p className="relative">
          <strong className={`${countClass} text-on-hero`}>{formatNumber(quality.withPhone, settings.locale)}</strong>
          <span className="block text-note leading-5">{t('ready')}</span>
        </p>
        {quality.withoutPhone > 0 && (
          <button type="button" className={`relative cursor-pointer ${hasScene ? '' : 'border-s border-line'}`} aria-expanded={isNoteOpen} aria-controls={NOTE_ID} onClick={() => setIsNoteOpen(!isNoteOpen)}>
            <strong className={`${countClass} text-hero-alt`}>{formatNumber(quality.withoutPhone, settings.locale)}</strong>
            <span className="block text-note leading-5 underline decoration-dotted underline-offset-4">{t('noNumber')}</span>
          </button>
        )}
      </div>
      <p id={NOTE_ID} hidden={!isNoteOpen} className="hero-note px-4 py-2 text-note">{t('noNumberWhy')}</p>
    </section>
  );
}

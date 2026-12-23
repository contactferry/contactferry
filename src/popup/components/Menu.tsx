import { useRef, type RefObject } from 'react';
import { formatDiagnostics } from '../../domain/diagnostics';
import { openFullTab, IS_FULL_TAB } from '../fullTab';
import { useSettings } from '../SettingsContext';
import { THEME_CHOICES, THEME_LABELS, type Theme, type ThemeChoice } from '../themes';
import type { ExtractedData } from '../useExtraction';
import { DiagnosticsDialog } from './DiagnosticsDialog';
import { Icon } from './Icon';
import { RescueDialog } from './RescueDialog';
import { TagsDialog } from './TagsDialog';

const MENU_ID = 'menu';

const Swatch = ({ theme }: { theme: Theme }) => (
  <span data-theme={theme} className="theme-swatch flex-1">
    <span className="mt-2 block h-2 bg-surface" />
  </span>
);

/** Drawn with the theme's own tokens; `auto` shows its day and night themes. */
const ThemeSwatch = ({ choice }: { choice: ThemeChoice }) => (
  <span className="flex h-4 w-6 shrink-0 overflow-hidden rounded-sm ring-1 ring-quiet/50" aria-hidden="true">
    {choice === 'auto' ? <><Swatch theme="cards" /><Swatch theme="night" /></> : <Swatch theme={choice} />}
  </span>
);

export function Menu({ data }: { data: ExtractedData | null }) {
  const { settings, update, t } = useSettings();
  const popover = useRef<HTMLDivElement>(null);
  const rescue = useRef<HTMLDialogElement>(null);
  const tags = useRef<HTMLDialogElement>(null);
  const diagnostics = useRef<HTMLDialogElement>(null);
  const itemClass = 'menu-item block w-full py-2 text-start';

  // Without a single number, a rescue copy would hold names only.
  const canRescue = data !== null && data.quality.verdict !== 'blocked';
  const show = (dialog: RefObject<HTMLDialogElement | null>) => {
    popover.current?.hidePopover();
    dialog.current?.showModal();
  };

  return (
    <>
      <button type="button" className="header-button" title={t('menu')} aria-label={t('menu')} popoverTarget={MENU_ID}>
        <Icon name="more" />
      </button>
      <div ref={popover} id={MENU_ID} popover="auto" className="floating absolute inset-auto end-3 top-12 m-0 w-68 rounded-lg p-1.5">
        <fieldset className="grid grid-cols-2 gap-0.5 border-b border-line pb-1">
          <legend className="px-2.5 pt-1.5 pb-1 text-xs text-quiet">{t('theme')}</legend>
          {THEME_CHOICES.map((choice) => (
            <label key={choice} className="menu-item flex items-center gap-2 py-1.5 has-checked:bg-field has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-mark">
              <input type="radio" name="theme" className="sr-only" checked={settings.theme === choice} onChange={() => update({ theme: choice })} />
              <ThemeSwatch choice={choice} />
              {t(THEME_LABELS[choice])}
            </label>
          ))}
        </fieldset>
        {canRescue && <button type="button" className={itemClass} onClick={() => show(rescue)}>{t('rescue')}</button>}
        <button type="button" className={itemClass} onClick={() => show(tags)}>{t('tags')}</button>
        {!IS_FULL_TAB && <button type="button" className={itemClass} onClick={() => openFullTab()}>{t('openInTab')}</button>}
        {data && <button type="button" className={itemClass} onClick={() => show(diagnostics)}>{t('diagnostics')}</button>}
      </div>
      {canRescue && <RescueDialog ref={rescue} data={data} />}
      <TagsDialog ref={tags} />
      {data && <DiagnosticsDialog ref={diagnostics} report={formatDiagnostics(data.schema, data.quality)} />}
    </>
  );
}

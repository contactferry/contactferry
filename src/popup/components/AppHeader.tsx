import { useSettings } from '../SettingsContext';
import type { ExtractedData } from '../useExtraction';
import { Icon } from './Icon';
import { LanguagePicker } from './LanguagePicker';
import { Logo } from './Logo';
import { Menu } from './Menu';

interface AppHeaderProps {
  data?: ExtractedData | null;
  isScanning?: boolean;
  /** Left out while there is nothing to read again. */
  onRefresh?: () => void;
}

export function AppHeader({ data = null, isScanning = false, onRefresh }: AppHeaderProps) {
  const { t } = useSettings();

  return (
    <header className="app-header relative flex shrink-0 items-center gap-2.5 px-4 py-2">
      <Logo />
      <div className="flex-1 leading-tight">
        <h1 className="font-semibold"><bdi dir="ltr">Contactferry</bdi></h1>
        <p className="text-xs opacity-75">{t('promise')}</p>
      </div>
      <LanguagePicker />
      {onRefresh && (
        <button type="button" className="header-button" title={t('refresh')} aria-label={t('refresh')} disabled={isScanning} onClick={onRefresh}>
          <Icon name="refresh" />
        </button>
      )}
      <Menu data={data} />
    </header>
  );
}

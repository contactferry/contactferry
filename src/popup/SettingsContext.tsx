import { createContext, use, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createTranslate, directionOf, type Translate } from '../i18n';
import { loadSettings, saveSettings, type Settings } from './settings';
import { resolveTheme, type Theme } from './themes';

interface SettingsContextValue {
  settings: Settings;
  /** The theme in use, with `auto` already resolved. */
  theme: Theme;
  update: (change: Partial<Settings>) => void;
  t: Translate;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const DEVICE_DARK = matchMedia('(prefers-color-scheme: dark)');

function subscribeToDevice(onChange: () => void): () => void {
  DEVICE_DARK.addEventListener('change', onChange);
  return () => DEVICE_DARK.removeEventListener('change', onChange);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(loadSettings);
  const { locale } = settings;
  const isDeviceDark = useSyncExternalStore(subscribeToDevice, () => DEVICE_DARK.matches);
  const theme = resolveTheme(settings.theme, isDeviceDark);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  const t = useMemo(() => createTranslate(locale), [locale]);
  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      theme,
      update: (change) => setSettings((current) => ({ ...current, ...change })),
      t,
    }),
    [settings, theme, t],
  );
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): SettingsContextValue {
  const value = use(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside SettingsProvider');
  return value;
}

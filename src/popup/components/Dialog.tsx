import type { ReactNode, RefObject } from 'react';
import { useSettings } from '../SettingsContext';

interface DialogProps {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  /** The main button, shown beside Close. */
  action?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
}

export function Dialog({ ref, title, action, onClose, children }: DialogProps) {
  const { t } = useSettings();
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} className="floating m-auto w-93 rounded-theme p-4 backdrop:bg-black/60">
      <h2 className="font-semibold">{title}</h2>
      {children}
      <div className="flex items-center gap-4">
        {action}
        <button type="button" className="text-button" onClick={() => ref.current?.close()}>{t('close')}</button>
      </div>
    </dialog>
  );
}

import type { ReactNode } from 'react';
import { useSettings } from '../SettingsContext';
import { Icon } from './Icon';

export type Tone = 'good' | 'warn' | 'bad';

const TONES: Record<Tone, { box: string; icon: string }> = {
  good: { box: 'bg-good-soft', icon: 'text-good' },
  warn: { box: 'bg-warn-soft', icon: 'text-warn' },
  bad: { box: 'bg-bad-soft', icon: 'text-bad' },
};

export const ToneIcon = ({ tone }: { tone: Tone }) => <Icon name={tone} className={`shrink-0 ${TONES[tone].icon}`} />;

interface NoticeProps {
  tone: Tone;
  /** Given when the message can be put away to make room. */
  onClose?: (() => void) | undefined;
  children: ReactNode;
}

/** Says what happened. The icon tells the tones apart without relying on colour. */
export function Notice({ tone, onClose, children }: NoticeProps) {
  const { t } = useSettings();
  return (
    <div className={`flex gap-2 rounded-theme px-3 py-2 text-note ${TONES[tone].box}`}>
      <ToneIcon tone={tone} />
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {onClose && (
        <button type="button" aria-label={t('close')} title={t('close')} className="-me-1.5 grid size-6 shrink-0 place-items-center self-start rounded-md" onClick={onClose}>
          <Icon name="close" className="size-4" />
        </button>
      )}
    </div>
  );
}

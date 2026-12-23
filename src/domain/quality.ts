import type { Directory } from './types';

export interface QualityReport {
  withPhone: number;
  saved: number;
  unsaved: number;
  withoutPhone: number;
  /** Saved contacts that would be lost. This, not `withoutPhone`, is alarming. */
  savedWithoutPhone: number;
  skippedSystem: number;
  verdict: 'blocked' | 'warning' | 'good';
}

export function assessQuality({ contacts, unresolved, skippedSystem }: Directory): QualityReport {
  const saved = contacts.filter((contact) => contact.isSaved).length;
  const savedWithoutPhone = unresolved.filter((contact) => contact.isSaved).length;

  return {
    withPhone: contacts.length,
    saved,
    unsaved: contacts.length - saved,
    withoutPhone: unresolved.length,
    savedWithoutPhone,
    skippedSystem,
    verdict: contacts.length === 0 ? 'blocked' : savedWithoutPhone > 0 ? 'warning' : 'good',
  };
}

import type { Contact } from '../../domain/types';
import { useSettings } from '../SettingsContext';

/** WhatsApp marks a name people chose for themselves with a tilde; so do we. */
export function PersonName({ contact }: { contact: Pick<Contact, 'name' | 'isSaved'> }) {
  const { t } = useSettings();
  if (!contact.name) return <span className="text-quiet">{t('noName')}</span>;
  return <bdi>{contact.isSaved ? contact.name : `~${contact.name}`}</bdi>;
}

export const PhoneNumber = ({ phone }: { phone: string }) => <bdi dir="ltr" className="tabular-nums">{phone}</bdi>;

import { useMemo, useState } from 'react';
import { selectMembers, toContacts, type Group } from '../../domain/groups';
import type { Contact, Phone } from '../../domain/types';
import { groupsWorkbook } from '../../exporters/workbook';
import { formatNumber } from '../../i18n';
import { Icon } from '../components/Icon';
import { PersonName, PhoneNumber } from '../components/PersonName';
import { SaveBar } from '../components/SaveBar';
import { useSettings } from '../SettingsContext';
import { useKept } from '../useKept';

interface GroupRowProps {
  group: Group;
  contactOf: (phone: Phone) => Contact | undefined;
  isSelected: boolean;
  onToggle: () => void;
}

function GroupRow({ group, contactOf, isSelected, onToggle }: GroupRowProps) {
  const { settings, t } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const name = group.name || t('unnamedGroup');

  return (
    <li>
      <div className="flex items-center gap-3 px-4 hover:bg-field">
        <label className="flex min-w-0 flex-1 items-center gap-3 py-2">
          <input type="checkbox" checked={isSelected} onChange={onToggle} />
          <span className="min-w-0">
            <bdi className="block truncate" title={name}>{name}</bdi>
            {group.unresolvedCount > 0 && <span className="text-quiet block text-xs">{t('hiddenMembers', { count: group.unresolvedCount })}</span>}
          </span>
        </label>
        <button type="button" className="flex items-center gap-0.5 rounded-sm py-2 tabular-nums active:text-mark" aria-expanded={isOpen} aria-label={`${t('showMembers', { name })} (${formatNumber(group.members.length, settings.locale)})`} onClick={() => setIsOpen(!isOpen)}>
          {formatNumber(group.members.length, settings.locale)}
          <Icon name="chevron" className={isOpen ? 'rotate-180' : ''} />
        </button>
      </div>
      {isOpen && (
        <ul className="pb-2 text-note">
          {group.members.map(({ phone, isAdmin }) => {
            const contact = contactOf(phone);
            return (
              <li key={phone} className="flex justify-between gap-3 py-1 ps-11 pe-4">
                <span className="min-w-0 truncate">
                  <PersonName contact={{ name: contact?.name ?? '', isSaved: contact?.isSaved ?? false }} />
                  {isAdmin && <span className="text-quiet"> · {t('admin')}</span>}
                </span>
                <PhoneNumber phone={phone} />
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export function GroupsView({ groups, contacts }: { groups: readonly Group[]; contacts: readonly Contact[] }) {
  const { t } = useSettings();
  // Null for all of them. Once some are chosen, a group that turns up later stays out.
  const [chosen, setChosen] = useKept<ReadonlySet<string> | null>('groups.chosen', null);
  const [includeAdmins, setIncludeAdmins] = useKept('groups.includeAdmins', true);
  const [unsavedOnly, setUnsavedOnly] = useKept('groups.unsavedOnly', false);

  const contactByPhone = useMemo(() => new Map(contacts.map((contact) => [contact.phone, contact])), [contacts]);
  const selected = useMemo(() => groups.filter((group) => chosen?.has(group.id) ?? true), [groups, chosen]);
  const members = useMemo(() => {
    const phones = selectMembers(selected, { groupIds: null, includeAdmins });
    return toContacts(phones, contacts).filter((contact) => !unsavedOnly || !contact.isSaved);
  }, [selected, contacts, includeAdmins, unsavedOnly]);

  const toggle = (id: string) => {
    const next = new Set(selected.map((group) => group.id));
    if (!next.delete(id)) next.add(id);
    setChosen(next.size === groups.length ? null : next);
  };
  const areAllSelected = selected.length === groups.length;
  const toggleAll = () => setChosen(areAllSelected ? new Set() : null);

  if (groups.length === 0) return <p className="text-quiet px-4 py-8">{t('noGroups')}</p>;
  return (
    <>
      <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 px-4 pt-3 pb-1">
        <label className="flex items-center gap-2"><input type="checkbox" checked={includeAdmins} onChange={() => setIncludeAdmins(!includeAdmins)} />{t('includeAdmins')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={unsavedOnly} onChange={() => setUnsavedOnly(!unsavedOnly)} />{t('unsavedOnly')}</label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <div className="sticky top-0 z-10 flex justify-between bg-surface px-4 py-2 font-semibold">
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={areAllSelected} ref={(box) => { if (box) box.indeterminate = !areAllSelected && selected.length > 0; }} onChange={toggleAll} />
            {t('selectAllGroups')}
          </label>
          {t('members')}
        </div>
        <ul>
          {groups.map((group) => (
            <GroupRow key={group.id} group={group} contactOf={(phone) => contactByPhone.get(phone)} isSelected={chosen?.has(group.id) ?? true} onToggle={() => toggle(group.id)} />
          ))}
        </ul>
        <p className="text-quiet px-4 pt-2 text-note">{t('groupsHint')}</p>
      </div>
      <SaveBar baseName="group_members" contacts={members} createSheets={(listed) => groupsWorkbook(selected, listed)} />
    </>
  );
}

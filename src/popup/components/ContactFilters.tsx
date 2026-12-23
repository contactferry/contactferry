import { useDeferredValue, useMemo } from 'react';
import { countByCountry, filterByRegion, type CountryCount } from '../../domain/countries';
import { filterByScope, searchContacts, type Scope } from '../../domain/selectContacts';
import type { Contact } from '../../domain/types';
import { regionName } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { useSettings } from '../SettingsContext';
import { useKept } from '../useKept';

const SCOPE_LABELS: Record<Scope, MessageKey> = { all: 'scopeAll', saved: 'scopeSaved', unsaved: 'scopeUnsaved' };
const SCOPES = Object.keys(SCOPE_LABELS) as Scope[];

/** A region code, null for numbers of no country, or undefined for every country. */
type RegionChoice = string | null | undefined;

const ALL_COUNTRIES = 'all';
const NO_COUNTRY = 'none';
const toValue = (region: RegionChoice): string => (region === undefined ? ALL_COUNTRIES : (region ?? NO_COUNTRY));

/** A choice in one of the lists, with what choosing it would show. */
interface TagCount {
  tag: string;
  count: number;
}

export interface ContactFilterState {
  /** The contacts that pass every filter. */
  shown: readonly Contact[];
  /** Changes with the filters, to start a list again from the top. */
  listKey: string;
  query: string;
  setQuery: (query: string) => void;
  scope: Scope;
  setScope: (scope: Scope) => void;
  scopeCounts: Record<Scope, number>;
  region: RegionChoice;
  setRegion: (region: RegionChoice) => void;
  countries: CountryCount[];
  /** Null for every tag. */
  tag: string | null;
  setTag: (tag: string | null) => void;
  tagCounts: TagCount[];
  clear: () => void;
}

const uniqueTags = (contacts: readonly Contact[]): string[] => [...new Set(contacts.flatMap((contact) => contact.tags))];

/** Search, saved or not, country and tag. Every count takes the other lists into account. */
export function useContactFilters(listName: string, contacts: readonly Contact[]): ContactFilterState {
  const [scope, setScope] = useKept<Scope>(`${listName}.scope`, 'all');
  const [chosenRegion, setRegion] = useKept<RegionChoice>(`${listName}.region`, undefined);
  const [chosenTag, setTag] = useKept<string | null>(`${listName}.tag`, null);
  const [query, setQuery] = useKept(`${listName}.query`, '');
  const search = useDeferredValue(query);

  // Options stay listed at zero, so the chosen one never vanishes from its list.
  const allTags = useMemo(() => uniqueTags(contacts), [contacts]);
  const allCountries = useMemo(() => countByCountry(contacts), [contacts]);
  // A choice lapses when its option goes: a tag removed or renamed, or a country gone after reading again.
  const region = allCountries.some((country) => country.region === chosenRegion) ? chosenRegion : undefined;
  const tag = chosenTag !== null && allTags.includes(chosenTag) ? chosenTag : null;

  const { filtered, scopeCounts, countries, tagCounts } = useMemo(() => {
    const byRegion = (list: readonly Contact[]) => (region === undefined ? list : filterByRegion(list, region));
    const byTag = (list: readonly Contact[]) => (tag === null ? list : list.filter((contact) => contact.tags.includes(tag)));
    const inScope = filterByScope(contacts, scope);
    const inScopeAndRegion = byRegion(inScope);
    const inRegionAndTag = byTag(byRegion(contacts));

    const saved = filterByScope(inRegionAndTag, 'saved').length;
    const regionCounts = new Map(countByCountry(byTag(inScope)).map((country) => [country.region, country.count]));
    return {
      filtered: byTag(inScopeAndRegion),
      scopeCounts: { all: inRegionAndTag.length, saved, unsaved: inRegionAndTag.length - saved },
      countries: allCountries.map((country) => ({ ...country, count: regionCounts.get(country.region) ?? 0 })),
      tagCounts: allTags.map((name) => ({ tag: name, count: inScopeAndRegion.filter((contact) => contact.tags.includes(name)).length })),
    };
  }, [contacts, scope, region, tag, allCountries, allTags]);
  const shown = useMemo(() => searchContacts(filtered, search), [filtered, search]);

  const clear = () => {
    setQuery('');
    setScope('all');
    setRegion(undefined);
    setTag(null);
  };

  return {
    shown, listKey: JSON.stringify([scope, toValue(region), tag, search]),
    query, setQuery, scope, setScope, scopeCounts, region, setRegion, countries, tag, setTag, tagCounts, clear,
  };
}

/** Goes at the top of the scrolling list. Whose contacts these are stays in view while there is room for rows below it. */
export function ContactFilters({ filters }: { filters: ContactFilterState }) {
  const { settings, t } = useSettings();
  const { query, setQuery, scope, setScope, scopeCounts, region, setRegion, countries, tag, setTag, tagCounts } = filters;
  const listClass = 'field min-w-0 flex-1 px-2 text-ellipsis';

  return (
    <>
      <div className="list-top z-10 bg-surface px-4 pt-2.5 pb-2">
        <div role="radiogroup" aria-label={t('scopeLabel')} className="mb-2 grid grid-cols-3 gap-1 rounded-theme bg-field p-1">
          {SCOPES.map((option) => (
            <label key={option} className="segment text-note leading-tight text-balance">
              <input type="radio" name="scope" value={option} className="sr-only" checked={scope === option} onChange={() => setScope(option)} />
              {t(SCOPE_LABELS[option], { count: scopeCounts[option] })}
            </label>
          ))}
        </div>
        <input type="search" className="field w-full" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('search')} aria-label={t('search')} />
      </div>
      <div className="flex gap-2 px-4 not-empty:pb-1.5">
        {countries.length > 1 && (
          <select className={listClass} aria-label={t('countryLabel')} value={toValue(region)} onChange={(event) => setRegion(countries.find((country) => toValue(country.region) === event.target.value)?.region)}>
            <option value={ALL_COUNTRIES}>{t('allCountries')}</option>
            {countries.map((country) => (
              <option key={toValue(country.region)} value={toValue(country.region)}>
                {t('optionCount', { name: country.region ? regionName(settings.locale, country.region) : t('noCountry'), count: country.count })}
              </option>
            ))}
          </select>
        )}
        {tagCounts.length > 0 && (
          <select className={listClass} aria-label={t('tagLabel')} value={tag === null ? '' : `#${tag}`} onChange={(event) => setTag(event.target.value.slice(1) || null)}>
            <option value="">{t('allTags')}</option>
            {tagCounts.map((option) => (
              <option key={option.tag} value={`#${option.tag}`}>{t('optionCount', { name: option.tag, count: option.count })}</option>
            ))}
          </select>
        )}
      </div>
    </>
  );
}

import type { RefObject, SubmitEvent } from 'react';
import { cleanText } from '../../domain/sanitize';
import { TAG_IDS, type TagId } from '../../domain/tagKeywords';
import { isolate } from '../../i18n';
import { useSettings } from '../SettingsContext';
import type { TagSettings } from '../settings';
import { TAG_LABELS } from '../useListedData';
import { Dialog } from './Dialog';

const COMMAS = /[,،、，]/;

/** Which tags to look for, the person's own ones, and whether files carry them. */
export function TagsDialog({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  const { settings: { tags }, update, t } = useSettings();
  const change = (part: Partial<TagSettings>) => update({ tags: { ...tags, ...part } });

  const toggle = (id: TagId) =>
    change({ hidden: tags.hidden.includes(id) ? tags.hidden.filter((hidden) => hidden !== id) : [...tags.hidden, id] });

  const add = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = cleanText(fields.get('name'));
    const words = String(fields.get('words')).split(COMMAS).map(cleanText).filter(Boolean);
    if (!name || words.length === 0) return;
    // The same name again replaces the tag, which is how one is edited.
    change({ own: [...tags.own.filter((tag) => tag.name !== name), { name, words }] });
    form.reset();
  };

  return (
    <Dialog ref={ref} title={t('tags')}>
      <p className="text-note text-quiet">{t('tagsHint')}</p>
      <div className="my-2 grid grid-cols-2 gap-1">
        {TAG_IDS.map((id) => (
          <label key={id} className="flex items-center gap-2 py-0.5">
            <input type="checkbox" checked={!tags.hidden.includes(id)} onChange={() => toggle(id)} />
            {t(TAG_LABELS[id])}
          </label>
        ))}
      </div>

      <form onSubmit={add} className="border-t border-line py-2">
        <h3 className="font-semibold">{t('ownTags')}</h3>
        <ul>
          {tags.own.map(({ name, words }) => (
            <li key={name} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 truncate"><bdi>{name}</bdi> <bdi className="text-note text-quiet">{words.join(', ')}</bdi></span>
              <button type="button" className="text-button text-note shrink-0" onClick={() => change({ own: tags.own.filter((tag) => tag.name !== name) })}>
                {t('removeTag', { name: isolate(name) })}
              </button>
            </li>
          ))}
        </ul>
        <input name="name" required maxLength={40} className="field mt-1 w-full" placeholder={t('tagName')} aria-label={t('tagName')} />
        <input name="words" required maxLength={400} className="field mt-2 w-full" placeholder={t('tagWords')} aria-label={t('tagWords')} />
        <button type="submit" className="text-button mt-2">{t('addTag')}</button>
      </form>

      <label className="flex items-start gap-2 border-t border-line pt-3 pb-4">
        <input type="checkbox" className="mt-0.5" checked={tags.inFiles} onChange={() => change({ inFiles: !tags.inFiles })} />
        <span>{t('tagsInFiles')}<span className="text-note text-quiet block">{t('tagsInFilesHint')}</span></span>
      </label>
    </Dialog>
  );
}

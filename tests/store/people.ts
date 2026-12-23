import type { Stores } from '../fixtures/extension';

export type StoreLocale = 'en' | 'ar';

/** Invented people. Their numbers cannot belong to anyone: see `phoneOf`. */
const NAMES: Record<StoreLocale, { top: string[]; first: string[]; last: string[]; groups: string[] }> = {
  en: {
    top: ['Aaliyah Khan', 'Adam Novak', 'Aisha Baker', 'Alan Reyes', 'Alice Ito'],
    first: ['Amelia', 'Ben', 'Chloe', 'Daniel', 'Elena', 'Farah', 'George', 'Hannah', 'Imran', 'Julia', 'Kofi', 'Layla', 'Marco', 'Nina', 'Omar', 'Priya', 'Rosa', 'Samuel', 'Tara', 'Yusuf'],
    last: ['Ahmed', 'Baker', 'Costa', 'Diaz', 'Evans', 'Fischer', 'Garcia', 'Haddad', 'Ito', 'Jones', 'Khan', 'Lopez', 'Moreau', 'Novak', 'Okafor', 'Patel', 'Reyes', 'Silva', 'Turner'],
    groups: ['Family', 'Football on Thursdays', 'Building 7 residents', 'Class of 2014', 'Book club', 'Office lunch'],
  },
  ar: {
    top: ['ابتسام الحداد', 'إبراهيم السالم', 'أبرار العلي', 'أثير الشامي', 'أحلام الزين'],
    first: ['أحمد', 'بدر', 'تالا', 'جاسم', 'حصة', 'خالد', 'دلال', 'راشد', 'سارة', 'شيخة', 'صالح', 'طلال', 'عائشة', 'فهد', 'لولوة', 'مريم', 'ناصر', 'نورة', 'هند', 'يوسف'],
    last: ['الأحمد', 'البدر', 'التميمي', 'الجابر', 'الحداد', 'الخطيب', 'الراشد', 'الزين', 'السالم', 'الشامي', 'الصالح', 'الطيب', 'العلي', 'الفارس', 'القاسم', 'الكاتب', 'المنصور', 'النجار', 'الهادي'],
    groups: ['العائلة', 'ديوانية الخميس', 'سكان العمارة 7', 'دفعة 2014', 'نادي القراءة', 'غداء المكتب'],
  },
};
const PEOPLE = 380;
const SAVED = 290;
const STRANGERS = 42;

const at = <T>(items: readonly T[], i: number): T => items[i % items.length] as T;

/** 07700 900 is kept by Ofcom for films, 555-01 by North America, and no Kuwaiti number starts with 0. */
const phoneOf = (i: number): string =>
  [`9650000${String(1200 + i * 7).padStart(4, '0')}`, `447700900${String(100 + i).padStart(3, '0')}`, `1${201 + i}55501${String(i % 100).padStart(2, '0')}`][[0, 1, 0, 2][i % 4] ?? 0] ?? '';

/** `top` sorts first, so the visible rows differ. After it, every first name meets every last name once. */
const nameOf = (locale: StoreLocale, i: number): string => {
  const { top, first, last } = NAMES[locale];
  return top[i] ?? `${at(first, i)} ${at(last, i + Math.floor(i / first.length))}`;
};

const lidOf = (i: number) => `${100000000000000 + i}@lid`;

export function storeData(locale: StoreLocale): { stores: Stores; oldFile: string } {
  const people = Array.from({ length: PEOPLE }, (_, i) => ({
    id: lidOf(i),
    phoneNumber: `${phoneOf(i)}@c.us`,
    ...(i < SAVED ? { name: nameOf(locale, i) } : { pushname: nameOf(locale, i) }),
  }));
  const strangers = Array.from({ length: STRANGERS }, (_, i) => ({ id: lidOf(1000 + i), pushname: at(NAMES[locale].first, i) }));
  const { groups } = NAMES[locale];
  const membersOf = (group: number) => people.filter((_, i) => (i * 7 + group * 5) % (group * 6 + 11) < 2).map(({ id }) => id);
  const idOf = (group: number) => `12036300000000001${group}@g.us`;

  return {
    stores: {
      contact: { keyPath: 'id', rows: [...people, ...strangers] },
      'group-metadata': { keyPath: 'id', rows: groups.map((subject, i) => ({ id: idOf(i), subject })) },
      participant: { keyPath: 'groupId', rows: groups.map((_, i) => ({ groupId: idOf(i), participants: membersOf(i), admins: membersOf(i).slice(0, 2) })) },
    },
    // A backup made before the last few people were added.
    oldFile: people
      .filter((_, i) => i % 17 !== 3)
      .map((_, i, kept) => `BEGIN:VCARD\r\nVERSION:3.0\r\nTEL:+${kept[i]?.phoneNumber.replace('@c.us', '')}\r\nEND:VCARD\r\n`)
      .join(''),
  };
}

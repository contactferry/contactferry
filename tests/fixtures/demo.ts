/** A larger invented address book, for judging the interface with real-looking text. */
const FIRST = ['أحمد', 'نورة', 'فهد', 'مريم', 'يوسف', 'دلال', 'Maria', 'خالد', 'شيخة', 'Omar', 'بدر', 'لطيفة'];
const LAST = ['العنزي', 'المطيري', 'الرشيدي', 'Santos', 'الكندري', 'العجمي', 'بو حمد', 'الشمري', 'Khan'];
const GROUPS = ['ديوانية الخميس', 'Building 7 – Residents', 'أولياء أمور الصف الثالث', 'فريق كرة القدم', 'عروض السوق 🛒'];
const SAVED = 260;
const PEOPLE = 340;
const STRANGERS = 55;

const at = <T>(items: readonly T[], i: number): T => items[i % items.length] as T;
const nameOf = (i: number) => `${at(FIRST, i)} ${at(LAST, Math.floor(i / FIRST.length))}`;
const phoneOf = (i: number) => `${at(['9655000', '9665000', '2010000'], i)}${String(10000 + i * 37)}`;
const lidOf = (i: number) => `${100000000000000 + i}@lid`;

export function demoStores() {
  const people = Array.from({ length: PEOPLE }, (_, i) => ({
    id: lidOf(i),
    phoneNumber: `${phoneOf(i)}@c.us`,
    ...(i < SAVED ? { name: nameOf(i) } : { pushname: nameOf(i) }),
  }));
  const strangers = Array.from({ length: STRANGERS }, (_, i) => ({ id: lidOf(1000 + i), pushname: nameOf(i) }));
  const membersOf = (group: number) =>
    people.filter((_, i) => (i * 7 + group * 3) % (group * 4 + 9) < 2).map((person) => person.id).concat(group % 2 ? lidOf(1000 + group) : []);

  return {
    contact: { keyPath: 'id', rows: [...people, ...strangers] },
    'out-contact': { keyPath: 'id', rows: [{ id: '96550009999@s.whatsapp.net', fullName: 'أبو عبدالله النجار' }] },
    'group-metadata': { keyPath: 'id', rows: GROUPS.map((subject, i) => ({ id: `12036300000000001${i}@g.us`, subject })) },
    participant: {
      keyPath: 'groupId',
      rows: GROUPS.map((_, i) => ({ groupId: `12036300000000001${i}@g.us`, participants: membersOf(i), admins: membersOf(i).slice(0, 2) })),
    },
  };
}

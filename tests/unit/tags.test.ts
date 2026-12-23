import { describe, expect, it } from 'vitest';
import { buildDirectory } from '../../src/domain/buildContacts';
import { defaultTagRules } from '../../src/domain/tagKeywords';
import { assignTags, tagContacts, withoutTags, type TagRule } from '../../src/domain/tags';
import { snapshotOf } from '../fixtures/whatsapp';

const RULES = defaultTagRules('en');
const tags = (name: string) => assignTags(name, RULES);
const matches = (keyword: string, name: string) =>
  assignTags(name, [{ id: 'x', keywords: [keyword] }]).length === 1;

describe('default rules', () => {
  it.each([
    ['Test Office', 'work'],
    ['فلان الدوام', 'work'],
    ['Dr. Test', 'doctor'],
    ['د.فلان', 'doctor'],
    ['دكتورة فلانة', 'doctor'],
    ['مستشفي الاختبار', 'doctor'],
    ['Test Delivery', 'delivery'],
    ['دريول البيت', 'delivery'],
    ['مندوب التوصيل', 'delivery'],
    ['Mom', 'family'],
    ['يمّه', 'family'],
    ['أبوي', 'family'],
  ])('tags %s as %s', (name, id) => {
    expect(tags(name)).toEqual([id]);
  });

  it.each(['أبو فلان', 'ام فلان', 'Adri', 'Homework', 'البنك الأهلي', 'أبي موعد', 'فهد الخالي', 'سعد العمي', ''])(
    'leaves %j untagged',
    (name) => {
      expect(tags(name)).toEqual([]);
    },
  );

  it.each([
    ['es', 'Médica Test', 'doctor'], ['es', 'medica test', 'doctor'], ['fr', 'Sœur Test', 'family'], ['fr', 'Livreur Test', 'delivery'],
    ['hi', 'डॉ. टेस्ट', 'doctor'], ['pt', 'Test Escritorio', 'work'], ['ru', 'Тетя Тест', 'family'], ['zh', '李医生', 'doctor'], ['zh', '快递小王', 'delivery'],
    ['fa', 'دندانپزشک تست', 'doctor'], ['fa', 'لوله\u200Cکش تست', 'work'], ['ur', 'ڈاکٹر ٹیسٹ', 'doctor'], ['tr', 'DAYIM Test', 'family'], ['tr', 'dayim test', 'family'],
    ['de', 'Zahnaerztin Büro', 'work'], ['it', 'Papa Test', 'family'], ['id', 'Kurir Test', 'delivery'], ['bn', 'ডাক্তার টেস্ট', 'doctor'],
    ['fil', 'Nanay Test', 'family'], ['ms', 'Klinik Test', 'doctor'], ['nl', 'Huisarts Test', 'doctor'], ['sw', 'Fundi Test', 'work'],
    ['mr', 'आई', 'family'], ['te', 'డాక్టర్ టెస్ట్', 'doctor'], ['ta', 'அம்மா', 'family'], ['ml', 'ഡോക്ടർ ടെസ്റ്റ്', 'doctor'], ['ml', 'ഡോക്ടര\u0D4D\u200D ടെസ്റ്റ്', 'doctor'],
  ])('knows the words of %s: %s', (language, name, id) => {
    expect(assignTags(name, defaultTagRules(language))).toEqual([id]);
    expect(tags(name)).toEqual([]);
  });

  it.each([['ur', 'ابو بکر'], ['ur', 'فہد الخالہ'], ['tr', 'eSIM Test'], ['fa', 'بمادر تست']])('leaves names of %s alone: %s', (language, name) => {
    expect(assignTags(name, defaultTagRules(language))).toEqual([]);
  });
  it('matches Arabic names typed on a Persian keyboard', () => {
    expect(tags('شرکة تست')).toEqual(['work']);
  });

  it('returns ids in rule order', () => {
    expect(tags('عمي دكتور في المكتب')).toEqual(['work', 'doctor', 'family']);
  });
});

describe('whole words', () => {
  it('ignores substrings', () => {
    expect(matches('dr', 'Adri')).toBe(false);
    expect(matches('ahmed', 'Mohammed')).toBe(false);
    expect(matches('حمد', 'محمد')).toBe(false);
    expect(matches('work', 'work2')).toBe(false);
  });

  it('accepts punctuation, underscores and emoji as boundaries', () => {
    for (const name of ['(work)', 'test_work', 'work🔧', 'Test-WORK']) {
      expect(matches('work', name), name).toBe(true);
    }
  });

  it('matches multi-word keywords', () => {
    expect(matches('delivery boy', 'Test Delivery   Boy')).toBe(true);
    expect(matches('خدمة توصيل', 'خدمه_توصيل')).toBe(true);
    expect(matches('delivery boy', 'delivery the boy')).toBe(false);
  });
});

describe('normalisation', () => {
  it.each([
    ['احمد', 'أَحْمَـــد'],
    ['إيمان', 'ايمان'],
    ['آمنة', 'امنه'],
    ['مستشفى', 'مستشفي'],
    ['CAFÉ', 'cafe\u0301'],
  ])('treats %s and %s alike', (keyword, name) => {
    expect(matches(keyword, name)).toBe(true);
    expect(matches(name, keyword)).toBe(true);
  });
});

describe('Arabic prefixes', () => {
  it.each(['التوصيل', 'والتوصيل', 'بالتوصيل', 'للتوصيل', 'وللتوصيل', 'وتوصيل', 'بتوصيل', 'لتوصيل'])(
    'matches %s',
    (name) => {
      expect(matches('توصيل', name)).toBe(true);
    },
  );

  it('allows only article prefixes on short keywords', () => {
    expect(matches('عمل', 'العمل')).toBe(true);
    expect(matches('عمل', 'وبالعمل')).toBe(true);
    expect(matches('عمي', 'بعمي')).toBe(false);
    expect(matches('شغل', 'وشغل')).toBe(false);
  });

  it('does not treat other letters as prefixes', () => {
    expect(matches('توصيل', 'متوصيل')).toBe(false);
  });
});

describe('user keywords', () => {
  it('escapes pattern characters', () => {
    expect(matches('c++', 'test c++')).toBe(true);
    expect(matches('a.b', 'axb')).toBe(false);
    expect(matches('(vip)', 'test (vip)')).toBe(true);
    expect(() => matches('[', 'test')).not.toThrow();
  });

  it('ignores blank keywords and empty rules', () => {
    const rules: TagRule[] = [
      { id: 'blank', keywords: ['', '  ', 'ـ'] },
      { id: 'empty', keywords: [] },
    ];
    expect(assignTags('Test Person', rules)).toEqual([]);
  });
});

it('tags 10,000 names quickly', () => {
  const started = performance.now();
  for (let i = 0; i < 10_000; i++) tags(`Test Person ${i} فلان الفلاني`);
  expect(performance.now() - started).toBeLessThan(2000);
});

it('tags contacts by name, once per label, and can take the tags off again', () => {
  const { contacts } = buildDirectory(snapshotOf([{ id: '96550000001@c.us', name: 'Dr Test Clinic' }, { id: '96550000002@c.us' }]));
  const tagged = tagContacts(contacts, [{ id: 'Health', keywords: ['dr'] }, { id: 'Health', keywords: ['clinic'] }]);
  expect(tagged.map((contact) => contact.tags)).toEqual([['Health'], []]);
  expect(withoutTags(tagged)).toEqual(contacts);
});

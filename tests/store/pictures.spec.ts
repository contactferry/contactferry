import { readFileSync } from 'node:fs';
import { expect, type BrowserContext, type Page } from '@playwright/test';
import sharp from 'sharp';
import type { ThemeChoice } from '../../src/popup/themes';
import { openFakeWhatsApp, openPopup, test } from '../fixtures/extension';
import { storeData, type StoreLocale } from './people';

const OUT = 'store/pictures';
const FONTS = 'node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic';
const dataUrl = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString('base64')}`;

const FONT_FACES = [400, 700]
  .flatMap((weight) => ['arabic', 'latin'].map((script) =>
    `@font-face{font-family:Plex;font-weight:${weight};src:url(${dataUrl('font/woff2', readFileSync(`${FONTS}-${script}-${weight}-normal.woff2`))});${script === 'arabic' ? 'unicode-range:U+0600-06FF,U+200C-200F,U+FE70-FEFF' : ''}}`))
  .join('');

/** Few words: the store shows these at half size. */
const TEXT: Record<StoreLocale, Record<'list' | 'save' | 'groups' | 'compare' | 'private', [title: string, note: string]>> = {
  en: {
    list: ['WhatsApp contacts, with their numbers', 'See everyone first. Save when you are ready.'],
    save: ['Save them for your phone, Google or Excel', 'With the next steps for iPhone and Android.'],
    groups: ['Save the people in your groups', 'Choose the groups, with or without admins.'],
    compare: ['See who is missing from an old backup', 'Then save only them.'],
    private: ['Nothing is uploaded', '23 languages. Six themes. Free and open source.'],
  },
  ar: {
    list: ['جهات اتصال واتساب، مع أرقامها', 'شاهد الجميع أولاً، ثم احفظ متى شئت.'],
    save: ['احفظها لهاتفك أو Google أو Excel', 'مع الخطوات التالية لآيفون وأندرويد.'],
    groups: ['احفظ أعضاء مجموعاتك', 'اختر المجموعات، مع المشرفين أو بدونهم.'],
    compare: ['اعرف من ينقص نسختك القديمة', 'ثم احفظ الناقصين فقط.'],
    private: ['لا يُرفع أي شيء', '23 لغة، وستة مظاهر، مجاني ومفتوح المصدر.'],
  },
};

const card = (x: number, y: number, scale: number, turn: number) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})"><rect x="-20" y="-14" width="40" height="28" rx="7" fill="#ff6b4a"/><circle cy="-5" r="5" fill="#f4fbf8"/><path d="M-9.500 9a9.500 8 0 0 1 19 0z" fill="#f4fbf8"/></g>`;

async function open(context: BrowserContext, locale: StoreLocale, theme: ThemeChoice = 'cards', address?: string): Promise<Page> {
  const popup = await openPopup(context, address);
  await popup.evaluate((settings) => localStorage.setItem('contactferry-settings', JSON.stringify(settings)), { locale, theme, splitSize: null });
  await popup.reload();
  await expect(popup.getByRole('tab')).toHaveCount(4);
  const browser = await context.newCDPSession(popup);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 420, height: 600, deviceScaleFactor: 2, mobile: false });
  return popup;
}

const shoot = async (popup: Page): Promise<string> => {
  await popup.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  return dataUrl('image/png', await popup.screenshot({ scale: 'device' }));
};

/** The store takes pictures without transparency. */
async function write(context: BrowserContext, name: string, width: number, height: number, html: string): Promise<void> {
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await sharp(await page.screenshot()).flatten().png({ compressionLevel: 9 }).toFile(`${OUT}/${name}.png`);
}

function slide(locale: StoreLocale, [title, note]: [string, string], popups: readonly string[]): string {
  const isArabic = locale === 'ar';
  const shots = popups.length === 1
    ? `<img src="${popups[0]}" style="width:490px;height:700px;top:50px;inset-inline-end:80px">`
    : popups.map((src, i) => `<img src="${src}" style="width:350px;height:500px;top:${70 + i * 80}px;inset-inline-end:${330 - i * 145}px">`).join('');
  return `<!doctype html><html lang="${locale}" dir="${isArabic ? 'rtl' : 'ltr'}"><style>${FONT_FACES}
    body{margin:0;width:1280px;height:800px;overflow:hidden;position:relative;background:#dcf0ea;color:#0b4f43;font-family:Plex}
    svg{position:absolute;inset:0}
    img{position:absolute;border-radius:14px;box-shadow:0 0 0 1px #0b4f4322,0 24px 60px #07382f55}
    div{position:absolute;top:0;height:640px;inset-inline-start:80px;width:${popups.length === 1 ? 570 : 440}px;display:flex;flex-direction:column;justify-content:center;gap:24px}
    h1{margin:0;font-size:${isArabic ? 62 : 60}px;line-height:${isArabic ? 1.35 : 1.12};letter-spacing:${isArabic ? 0 : '-0.02em'};text-wrap:balance}
    p{margin:0;font-size:29px;line-height:1.45;color:#10201d;text-wrap:balance}
  </style><svg viewBox="0 0 1280 800"><path d="M0 690Q320 730 640 700Q960 730 1280 690V800H0Z" fill="#0b4f43"/>
    ${(isArabic ? [1190, 1050, 925] : [90, 230, 355]).map((x, i) => card(x, 672 + i * 12, 2.5 - i * 0.5, (isArabic ? -1 : 1) * [-9, 6, -5][i]!)).join('')}
  </svg><div><h1>${title}</h1><p>${note}</p></div>${shots}</html>`;
}

for (const locale of ['en', 'ar'] as const) {
  test(`screenshots (${locale})`, async ({ context }) => {
    const { stores, oldFile } = storeData(locale);
    await openFakeWhatsApp(context, stores);
    const text = TEXT[locale];
    const add = (name: string, copy: [string, string], ...popups: string[]) => write(context, `${name}-${locale}`, 1280, 800, slide(locale, copy, popups));

    const popup = await open(context, locale);
    await add('1-list', text.list, await shoot(popup));

    await Promise.all([popup.waitForEvent('download'), popup.locator('.primary-button.w-full').click()]);
    await expect(popup.getByRole('status').getByRole('listitem')).toHaveCount(2);
    await add('2-save', text.save, await shoot(popup));

    await popup.getByRole('tab').nth(1).click();
    await expect(popup.getByRole('checkbox').first()).toBeVisible();
    await add('3-groups', text.groups, await shoot(popup));

    const compare = await open(context, locale, 'cards', 'popup.html?tab=backup');
    await compare.locator('input[type=file]').setInputFiles({ name: 'contacts_2024.vcf', mimeType: 'text/vcard', buffer: Buffer.from(oldFile) });
    await expect(compare.getByRole('row').first()).toBeVisible();
    await add('4-compare', text.compare, await shoot(compare));

    const themes: string[] = [];
    for (const theme of ['night', 'phonebook', 'ticket'] as const) themes.push(await shoot(await open(context, locale, theme)));
    await add('5-private', text.private, ...themes);
  });
}

test('promotional tiles', async ({ context }) => {
  const logo = `<path d="M48 9H17a9 9 0 0 0-9 9v28a9 9 0 0 0 9 9h31" fill="none" stroke="#f4fbf8" stroke-width="11" stroke-linecap="round"/>${card(42, 32, 1, 0)}`;
  const tile = (width: number, height: number, size: number, cards: string) =>
    `<!doctype html><style>body{margin:0;background:#0f7a5c;overflow:hidden}svg{display:block}</style><svg width="${width}" height="${height}">
      <path d="M0 ${height * 0.8}Q${width / 2} ${height * 0.95} ${width} ${height * 0.8}V${height}H0Z" fill="#0b4f43"/>${cards}
      <g transform="translate(${(width - size) / 2} ${(height - size) / 2}) scale(${size / 64})">${logo}</g></svg>`;
  await write(context, 'tile-small', 440, 280, tile(440, 280, 168, [card(48, 214, 1.5, -9), card(392, 214, 1.5, 9), card(396, 62, 1, 12), card(44, 66, 1, -12)].join('')));
  await write(context, 'tile-marquee', 1400, 560, tile(1400, 560, 340, [card(130, 430, 4.4, -9), card(360, 470, 2.8, 6), card(1040, 470, 2.8, -6), card(1270, 430, 4.4, 9), card(230, 150, 2, -12), card(1170, 150, 2, 12)].join('')));
});

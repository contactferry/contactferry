import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { isoDate } from '../../src/exporters/isoDate';
import { LOCALE_NAMES } from '../../src/i18n';
import { THEMES } from '../../src/popup/themes';
import { demoStores } from '../fixtures/demo';
import { openFakeWhatsApp, openFirstPopup, openPopup, test, type Stores } from '../fixtures/extension';
import { STORES } from '../fixtures/whatsapp';

const MANY_CONTACTS = 1200;

const contactsOnly = (rows: object[]): Stores => ({ contact: { keyPath: 'id', rows } });

async function exportText(popup: Page, button: string | RegExp): Promise<{ name: string; text: string }> {
  const [file] = await Promise.all([popup.waitForEvent('download'), popup.getByRole('button', { name: button }).click()]);
  const name = file.suggestedFilename();
  const path = test.info().outputPath(name);
  await file.saveAs(path);
  return { name, text: await readFile(path, 'utf8') };
}

const saveButton = /^Save \d/;

/** A saved file's name with today's date in it. */
const dated = (name: string, rest: string) => `${name}_${isoDate(new Date())}${rest}`;

async function chooseLanguage(popup: Page, locale: string): Promise<void> {
  await popup.locator('.language-button').click();
  await popup.locator(`.language-option[lang="${locale}"]`).click();
}

const chooseScope = (popup: Page, scope: 'all' | 'saved' | 'unsaved') =>
  popup.locator('label').filter({ has: popup.locator(`input[name="scope"][value="${scope}"]`) }).click();

test('reads nothing until people agree, and asks once', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openFirstPopup(context);
  const agree = popup.getByRole('button', { name: 'Agree and show my contacts' });
  await expect(popup.getByText('It never reads your messages.')).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Read again' })).toHaveCount(0);
  await chooseLanguage(popup, 'fr');
  await chooseLanguage(popup, 'en');
  await popup.reload();
  await expect(agree).toBeVisible();
  expect(await popup.evaluate(() => window.reads)).toBe(0);

  await agree.click();
  await expect(popup.getByRole('row')).toHaveCount(4);
  expect(await popup.evaluate(() => window.reads)).toBe(1);
  await popup.reload();
  await expect(popup.getByRole('row')).toHaveCount(4);
  await expect(agree).toHaveCount(0);
});

test('fits the question in the popup in every language', async ({ context }) => {
  const popup = await openFirstPopup(context);
  for (const locale of Object.keys(LOCALE_NAMES)) {
    await chooseLanguage(popup, locale);
    await expect(popup.locator('html')).toHaveAttribute('lang', locale);
    const size = await popup.evaluate(() => [document.documentElement.scrollWidth, document.querySelector('.page')!.scrollHeight]);
    expect(size[0], locale).toBe(420);
    expect(size[1], locale).toBeLessThanOrEqual(600);
    await popup.screenshot({ path: `test-results/consent-${locale}.png` });
  }
});

test('exports resolved contacts in every format', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);

  await expect(popup.getByRole('row')).toHaveCount(4);
  await expect(popup.getByRole('row', { name: /Sara Test/ })).toContainText('+96550000001');
  await expect(popup.getByRole('table')).not.toContainText('100000000000');

  const vcf = await exportText(popup, saveButton);
  expect(vcf.name).toBe(dated('contacts', '.vcf'));
  expect(vcf.text.match(/TEL;TYPE=CELL:(.+)\r\n/g)).toHaveLength(3);

  await popup.getByText('Google', { exact: true }).click();
  expect((await exportText(popup, saveButton)).text).toContain('"Sara Test",Mobile,"+96550000001"');
  await popup.getByText('Excel', { exact: true }).click();
  expect((await exportText(popup, saveButton)).name).toBe(dated('contacts', '.xlsx'));
});

test('saves exactly what the filters list', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);

  await chooseScope(popup, 'saved');
  await expect(popup.getByRole('button', { name: 'Save 2 to a file' })).toBeVisible();
  await popup.getByRole('searchbox').fill('nour');
  await expect(popup.getByRole('button', { name: 'Save 1 to a file' })).toBeVisible();
  expect((await exportText(popup, saveButton)).text).not.toContain('Sara');
});

test('exports members of the chosen groups', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await popup.getByRole('tab', { name: 'Groups', exact: true }).click();

  await expect(popup.getByText('Hidden numbers: 1')).toBeVisible();
  await popup.getByRole('button', { name: 'Show the members of Football' }).click();
  await expect(popup.getByRole('listitem').filter({ hasText: '+96550000001' }).last()).toContainText('Admin');
  await expect(popup.getByRole('button', { name: 'Save 2 to a file' })).toBeVisible();

  await popup.getByLabel('Include admins').uncheck();
  const withoutAdmins = await exportText(popup, 'Save 1 to a file');
  expect(withoutAdmins.name).toBe(dated('group_members', '.vcf'));
  expect(withoutAdmins.text).toContain('+966500000002');

  await popup.getByLabel('All groups').uncheck();
  await expect(popup.getByRole('button', { name: 'Save 0 to a file' })).toBeDisabled();
});

test('ranks unsaved people found in several groups', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await popup.getByRole('tab', { name: 'Shared groups' }).click();

  await expect(popup.getByRole('row')).toHaveCount(2);
  await expect(popup.getByRole('row').last()).toContainText('Football\u2069 and \u2068Building 7');
  expect((await exportText(popup, 'Save 1 to a file')).name).toBe(dated('shared_groups', '.vcf'));
});

const vcf = (name: string, ...phones: string[]) => ({
  name,
  mimeType: 'text/vcard',
  buffer: Buffer.from(phones.map((phone) => `BEGIN:VCARD\r\nVERSION:3.0\r\nTEL:${phone}\r\nEND:VCARD\r\n`).join('')),
});

test('lists and saves only the people an older file lacks', async ({ context }) => {
  await openFakeWhatsApp(context);
  const page = await openPopup(context, 'popup.html?tab=backup');
  // Sara by her local number, Khalid in full; Nour is the one left out.
  await page.locator('input[type=file]').setInputFiles([vcf('old.vcf', '5000 0001'), vcf('more.vcf', '+966500000002')]);

  await expect(page.getByRole('heading', { name: 'Not in your file: 1' })).toBeVisible();
  await expect(page.getByRole('row').last()).toContainText('Nour Test');
  const missing = await exportText(page, 'Save 1 to a file');
  expect(missing.name).toBe(dated('missing_contacts', '.vcf'));
  expect(missing.text.match(/BEGIN:VCARD/g)).toHaveLength(1);

  // The result outlives a look at another tab.
  await page.getByRole('tab', { name: 'Contacts' }).click();
  await page.getByRole('tab', { name: 'Compare' }).click();
  await expect(page.getByRole('heading', { name: 'Not in your file: 1' })).toBeVisible();
});

test('finds nobody missing from its own export, dropped on the page', async ({ context }) => {
  const rows = Array.from({ length: MANY_CONTACTS }, (_, i) => ({ id: `${96550000000 + i}@c.us`, name: `Person ${i}` }));
  await openFakeWhatsApp(context, contactsOnly(rows));
  const page = await openPopup(context, 'popup.html?tab=contacts');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: saveButton }).click()]);
  const bytes = [...(await readFile(await file.path()))];

  await page.getByRole('tab', { name: 'Compare' }).click();
  const transfer = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], 'contacts_vcf.zip'));
    return data;
  }, bytes);
  await page.getByRole('heading', { name: 'Who is missing' }).dispatchEvent('drop', { dataTransfer: transfer });
  await expect(page.getByText('Everyone here is already in your file.')).toBeVisible();
  await expect(page.getByText(/Numbers read from .*: 1,200/)).toBeVisible();
});

test('explains a file it cannot compare', async ({ context }) => {
  await openFakeWhatsApp(context);
  const page = await openPopup(context, 'popup.html?tab=backup');
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText('is not a contacts file');
});

test('opens a full tab to choose a file, because the popup may close', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await popup.getByRole('tab', { name: 'Compare' }).click();
  const [tab] = await Promise.all([context.waitForEvent('page'), popup.getByRole('button', { name: 'Choose a file' }).click()]);
  await expect(tab.getByRole('tab', { name: 'Compare' })).toHaveAttribute('aria-selected', 'true');
  await expect(tab.getByText('Or drop it here')).toBeVisible();
});

test('filters by country, and saves what the filters list', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  const country = popup.getByRole('combobox', { name: 'Country' });
  await expect(country.getByRole('option')).toHaveCount(4);
  await country.selectOption({ label: 'Saudi Arabia (1)' });
  expect((await exportText(popup, 'Save 1 to a file')).text).toContain('+966500000002');

  // Khalid is not saved, so the two filters together leave nobody.
  await chooseScope(popup, 'saved');
  await expect(popup.getByRole('button', { name: 'Save 0 to a file' })).toBeDisabled();
  await expect(country).toHaveValue('SA');
  await popup.getByRole('button', { name: 'Show everyone' }).click();
  await expect(popup.getByRole('button', { name: 'Save 3 to a file' })).toBeEnabled();
  await chooseLanguage(popup, 'ar');
  await expect(popup.getByRole('option', { name: 'الكويت (1)' })).toBeAttached();
});

test('keeps the search in view, and starts each result from the top', async ({ context }) => {
  await openFakeWhatsApp(context, demoStores());
  const popup = await openPopup(context);
  const search = popup.getByRole('searchbox');
  await popup.getByRole('row').nth(80).scrollIntoViewIfNeeded();
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(popup.getByRole('combobox', { name: 'Country' })).not.toBeInViewport();
  await popup.screenshot({ path: 'test-results/scrolled.png' });

  await search.fill('maria');
  await expect(popup.getByRole('combobox', { name: 'Country' })).toBeInViewport();
  await expect(search).toBeFocused();
});

test('shows a contact as a code, with the mouse or the keyboard', async ({ context }) => {
  await openFakeWhatsApp(context, demoStores());
  const popup = await openPopup(context);
  const people = popup.getByRole('row').getByRole('button');
  const dialog = popup.getByRole('dialog', { name: 'QR code' });
  await people.nth(2).click();
  await expect(dialog.getByRole('img', { name: 'QR code' })).toBeVisible();
  const chosen = popup.getByRole('row').nth(3).getByRole('cell').last();
  await expect(dialog).toContainText(await chosen.innerText());
  await popup.screenshot({ path: 'test-results/qr-en.png' });
  await popup.keyboard.press('Escape');
  await expect(people.nth(2)).toBeFocused();

  // One Tab stop for the whole list, and arrow keys inside it.
  await popup.keyboard.press('ArrowDown');
  await expect(people.nth(3)).toBeFocused();
  await popup.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await popup.keyboard.press('Escape');
  await popup.keyboard.press('Tab');
  await expect(popup.getByRole('button', { name: /^Show \d+ more/ })).toBeFocused();
});

test('says where the file is and what to do with it', async ({ context }) => {
  await openFakeWhatsApp(context, demoStores());
  const popup = await openPopup(context);
  const status = popup.getByRole('status');
  await exportText(popup, saveButton);
  await expect(status).toContainText('Downloads folder');
  await expect(status.getByRole('listitem')).toHaveText([/^iPhone: .*contacts_[\d-]+\.vcf/, /^Android: .*contacts_[\d-]+\.vcf/]);
  await popup.screenshot({ path: 'test-results/saved-en.png' });

  // Put away, it gives the list its room back.
  await status.getByRole('button', { name: 'Close' }).click();
  await expect(status).toBeEmpty();
  await expect(popup.getByRole('button', { name: saveButton })).toBeFocused();

  await popup.getByText('Google', { exact: true }).click();
  await exportText(popup, saveButton);
  await expect(status.getByRole('listitem')).toHaveText([/^Google Contacts: .*contacts\.google\.com/]);
  await popup.getByText('Excel', { exact: true }).click();
  await exportText(popup, saveButton);
  await expect(status).toContainText(dated('contacts', '.xlsx'));
  await expect(status.getByRole('listitem')).toHaveCount(0);
});

test('keeps every choice through other tabs and reading again, until the popup closes', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await chooseScope(popup, 'saved');
  await popup.getByRole('searchbox').fill('nour');
  await popup.getByRole('tab', { name: 'Groups', exact: true }).click();
  await popup.getByRole('checkbox', { name: 'Football' }).uncheck();
  await popup.getByLabel('Include admins').uncheck();

  await popup.getByRole('button', { name: 'Read again' }).click();
  await expect(popup.getByRole('tab', { name: 'Groups', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(popup.getByRole('checkbox', { name: 'Football' })).not.toBeChecked();
  await expect(popup.getByRole('checkbox', { name: 'Building 7' })).toBeChecked();
  await expect(popup.getByLabel('Include admins')).not.toBeChecked();

  await popup.getByRole('tab', { name: 'Contacts' }).click();
  await expect(popup.getByRole('searchbox')).toHaveValue('nour');
  await expect(popup.getByRole('button', { name: 'Save 1 to a file' })).toBeVisible();
  await popup.getByRole('button', { name: 'Show everyone' }).click();
  await expect(popup.getByRole('button', { name: 'Save 3 to a file' })).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Show everyone' })).toHaveCount(0);

  await chooseScope(popup, 'saved');
  await popup.reload();
  await expect(popup.getByRole('button', { name: 'Save 3 to a file' })).toBeVisible();
});

test('leaves the country filter out when there is one country', async ({ context }) => {
  await openFakeWhatsApp(context, contactsOnly([{ id: '96550000001@c.us', name: 'Sara' }]));
  const popup = await openPopup(context);
  await expect(popup.getByRole('row')).toHaveCount(2);
  await expect(popup.getByRole('combobox', { name: 'Country' })).toHaveCount(0);
});

test('guesses tags from names, and writes them to files only when asked', async ({ context }) => {
  await openFakeWhatsApp(context, contactsOnly([
    { id: '96550000001@c.us', name: 'Dr Sara' },
    { id: '96550000002@c.us', name: 'Omar Office' },
    { id: '96550000003@c.us', name: 'Nour Thursday' },
  ]));
  const popup = await openPopup(context);
  const tag = popup.getByRole('combobox', { name: 'Tag' });
  await tag.selectOption({ label: 'Doctors (1)' });
  expect((await exportText(popup, 'Save 1 to a file')).text).not.toContain('CATEGORIES');

  await popup.getByRole('button', { name: 'More options' }).click();
  await popup.getByRole('button', { name: 'Tags' }).click();
  const dialog = popup.getByRole('dialog', { name: 'Tags' });
  await dialog.getByRole('checkbox', { name: 'Doctors' }).uncheck();
  await dialog.getByRole('checkbox', { name: 'Add tags to saved files' }).check();
  await dialog.getByRole('textbox', { name: 'Tag name' }).fill('Diwaniya');
  await dialog.getByRole('textbox', { name: 'Words in the name' }).fill('thursday، friday,');
  await dialog.getByRole('button', { name: 'Add tag' }).click();
  await expect(dialog.getByRole('listitem')).toContainText('thursday, friday');
  await popup.screenshot({ path: 'test-results/tags-en.png' });
  await dialog.getByRole('button', { name: 'Close' }).click();

  // The tag that was chosen is gone, so its filter is too.
  await expect(popup.getByRole('button', { name: 'Save 3 to a file' })).toBeVisible();
  await popup.reload();
  await tag.selectOption({ label: 'Diwaniya (1)' });
  expect((await exportText(popup, 'Save 1 to a file')).text).toContain('CATEGORIES:Diwaniya\r\n');

  await popup.getByRole('button', { name: 'More options' }).click();
  await popup.getByRole('button', { name: 'Tags' }).click();
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(0);
});

test('lists every language with its flag, all in sight', async ({ context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, 'languages', { value: ['en-US', 'ar-KW', 'ja'] }));
  const popup = await openPopup(context);
  await popup.setViewportSize({ width: 420, height: 600 });
  const button = popup.getByRole('button', { name: 'Language: English' });
  await button.click();
  const dialog = popup.getByRole('dialog', { name: 'Language' });
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText(['Suggested languages', 'Other languages']);
  await expect(dialog.getByRole('region', { name: 'Suggested languages' }).getByRole('button')).toHaveText(['English', 'العربية']);
  const options = dialog.locator('.language-option');
  await expect(options).toHaveCount(Object.keys(LOCALE_NAMES).length);
  for (const option of await options.all()) {
    await expect(option).toBeInViewport({ ratio: 1 });
    await expect(option.locator('.flag')).toBeVisible();
    expect(await option.evaluate((element) => element.scrollWidth - element.clientWidth), await option.innerText()).toBeLessThanOrEqual(0);
  }
  await expect(options.filter({ hasText: 'English' })).toBeFocused();
  await popup.screenshot({ path: 'test-results/languages-en.png' });

  await options.filter({ hasText: 'اردو' }).click();
  await expect(popup.locator('.language-button')).toBeFocused();
  await expect(popup.locator('html')).toHaveAttribute('dir', 'rtl');
  await popup.locator('.language-button').click();
  await popup.screenshot({ path: 'test-results/languages-ur.png' });
  await popup.locator('.language-option[lang="ar"]').click();
  await popup.locator('.language-button').click();
  await popup.screenshot({ path: 'test-results/languages-ar.png' });
});

for (const locale of Object.keys(LOCALE_NAMES)) {
  test(`fits the popup in every view (${locale})`, async ({ context }) => {
    await openFakeWhatsApp(context, demoStores());
    const popup = await openPopup(context);
    await chooseLanguage(popup, locale);
    await expect(popup.locator('html')).toHaveAttribute('lang', locale);
    const overflow = () => popup.evaluate(() =>
      [...document.querySelectorAll('html, .tabs, .app-header, .hero, .save-bar, .segment, .primary-button, dialog[open]')]
        .filter((element) => element.scrollWidth > element.clientWidth + 1)
        .map((element) => `${element.className || element.tagName}: ${element.scrollWidth} > ${element.clientWidth}`));

    // all() does not wait: before the contacts are read there are no tabs, and nothing would be checked.
    await expect(popup.getByRole('tab')).toHaveCount(4);
    for (const [i, tab] of (await popup.getByRole('tab').all()).entries()) {
      await tab.click();
      expect(await overflow(), `tab ${i}`).toEqual([]);
      if (i === 0) await popup.screenshot({ path: `test-results/locale-${locale}.png` });
    }
    // Every dialog in the menu, by its place: rescue copy, then tags.
    for (const [i, name] of ['rescue', 'tags'].entries()) {
      await popup.locator('.header-button').last().click();
      await popup.locator('#menu button').nth(i).click();
      expect(await overflow(), name).toEqual([]);
      await popup.screenshot({ path: `test-results/locale-${locale}-${name}.png` });
      await popup.keyboard.press('Escape');
    }
  });
}

test('saves everything in one rescue copy, whatever the filters say', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await popup.getByRole('searchbox').fill('nour');
  await popup.getByRole('button', { name: 'More options' }).click();
  await popup.getByRole('button', { name: 'Rescue copy' }).click();
  const dialog = popup.getByRole('dialog', { name: 'Rescue copy' });
  await dialog.screenshot({ path: 'test-results/rescue-en.png' });
  const [file] = await Promise.all([popup.waitForEvent('download'), dialog.getByRole('button', { name: 'Save everything' }).click()]);

  expect(file.suggestedFilename()).toMatch(/^Contactferry_Rescue_\d{4}-\d{2}-\d{2}\.zip$/);
  const entries = unzipSync(await readFile(await file.path()));
  expect(Object.keys(entries).sort()).toEqual(['README.txt', 'contacts.vcf', 'contacts_full.xlsx', 'contacts_google.csv', 'groups_report.html']);
  expect(strFromU8(entries['contacts.vcf'] ?? new Uint8Array()).match(/BEGIN:VCARD/g)).toHaveLength(3);
  await expect(dialog.getByRole('status')).toContainText('README.txt');

  const report = await context.newPage();
  await report.setContent(strFromU8(entries['groups_report.html'] ?? new Uint8Array()));
  await expect(report.getByRole('heading', { name: 'Football' })).toBeVisible();
  await report.screenshot({ path: 'test-results/report-en.png' });
});

test('says when everyone in several groups is already saved', async ({ context }) => {
  const saved = STORES.contact.rows.map((row) => ({ ...row, name: 'Saved' }));
  await openFakeWhatsApp(context, { ...STORES, contact: { keyPath: 'id', rows: saved } });
  const popup = await openPopup(context);
  await popup.getByRole('tab', { name: 'Shared groups' }).click();
  await expect(popup.getByText('People: 1.')).toBeVisible();
  await popup.getByRole('button', { name: 'Show them' }).click();
  await expect(popup.getByRole('button', { name: 'Save 1 to a file' })).toBeEnabled();
});

test('reports a save until the list changes, in the language in use', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  const status = popup.getByRole('status');
  await exportText(popup, saveButton);
  await expect(status).toContainText('Saved');
  await chooseLanguage(popup, 'ar');
  await expect(status).toContainText('تم حفظ');
  await chooseScope(popup, 'saved');
  await expect(status).toBeEmpty();

  await popup.evaluate(() => { URL.createObjectURL = () => { throw new Error('no space'); }; });
  await popup.getByRole('button', { name: /^حفظ \d/ }).click();
  await expect(status).toContainText('تعذّر إنشاء الملف');
});

// Chrome's own setting: "Very small" is 9, "Small" 12, "Very large" 24.
for (const fontSize of [9, 12, 24]) {
  test(`holds together at a browser font size of ${fontSize}`, async ({ context }) => {
    await openFakeWhatsApp(context, demoStores());
    const popup = await openPopup(context);
    const browser = await context.newCDPSession(popup);
    await browser.send('Page.setFontSizes', { fontSizes: { standard: fontSize } });
    await popup.setViewportSize({ width: fontSize > 16 ? 525 : 420, height: 600 });

    const sizeOf = (locator: ReturnType<Page['locator']>) => locator.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
    const body = await sizeOf(popup.locator('body'));
    expect(body).toBeGreaterThanOrEqual(14);
    expect(await sizeOf(popup.getByRole('button', { name: 'Try 5 contacts first' }))).toBeLessThan(body);
    expect(await popup.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await popup.screenshot({ path: `test-results/font-${fontSize}.png` });

    await exportText(popup, saveButton);
    const status = popup.getByRole('status');
    await expect(status.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
    await popup.screenshot({ path: `test-results/saved-${fontSize}.png` });
    await status.getByRole('listitem').last().scrollIntoViewIfNeeded();
    await expect(status.getByRole('listitem').last()).toBeInViewport({ ratio: 1 });
  });
}

test('gives every button room to be pressed', async ({ context }) => {
  await openFakeWhatsApp(context, demoStores());
  const popup = await openPopup(context);
  await expect(popup.getByRole('button', { name: saveButton })).toBeVisible();
  for (const button of await popup.getByRole('button').filter({ visible: true }).all()) {
    const box = await button.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0), await button.innerText()).toBeGreaterThanOrEqual(24);
  }
});

test('uses the bundled font instead of the one Chrome gives extensions', async ({ context }) => {
  const popup = await openPopup(context);
  await expect
    .poll(() => popup.evaluate(() => [...document.fonts].some((font) => font.family === 'Plex Arabic' && font.status === 'loaded')))
    .toBe(true);
});

test('moves between tabs with the arrow keys', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await popup.getByRole('tab', { name: 'Contacts' }).press('ArrowRight');
  await expect(popup.getByRole('tab', { name: 'Groups', exact: true })).toBeFocused();
  await expect(popup.getByText('Building 7')).toBeVisible();
});

test('mirrors the interface in Arabic and stores preferences only', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  await chooseLanguage(popup, 'ar');
  await popup.getByRole('button', { name: 'خيارات أخرى' }).click();
  await popup.getByText('ليلي').click();
  await popup.reload();

  await expect(popup.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(popup.locator('html')).toHaveAttribute('data-theme', 'night');
  await expect(popup.getByRole('row')).toHaveCount(4);
  const stored = await popup.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toMatch(/Sara|9655/);
});

test('packs a large export into one zip', async ({ context }) => {
  const rows = Array.from({ length: MANY_CONTACTS }, (_, i) => ({ id: `${96550000000 + i}@c.us`, name: `Person ${i}` }));
  await openFakeWhatsApp(context, contactsOnly(rows));
  const popup = await openPopup(context);
  await expect(popup.getByText('3 files in a zip.')).toBeVisible();
  expect((await exportText(popup, saveButton)).name).toBe(dated('contacts', '_vcf.zip'));
});

test('refuses to save names without numbers', async ({ context }) => {
  await openFakeWhatsApp(context, contactsOnly([{ id: '100000000000001@lid', name: 'Name only' }]));
  const popup = await openPopup(context);
  await expect(popup.getByRole('alert')).toContainText('names here, but no numbers');
  await expect(popup.getByRole('button', { name: saveButton })).toHaveCount(0);
});

test('asks for WhatsApp Web when it is not open', async ({ context }) => {
  const popup = await openPopup(context);
  await expect(popup.getByRole('alert')).toContainText('Open WhatsApp Web in this browser');
});

test('the page policy blocks network requests', async ({ context }) => {
  const popup = await openPopup(context);
  const outcome = await popup.evaluate(() => fetch('https://example.com').then(() => 'sent', () => 'blocked'));
  expect(outcome).toBe('blocked');
});

test('explains the people without a number', async ({ context }) => {
  await openFakeWhatsApp(context);
  const popup = await openPopup(context);
  const note = popup.getByText('WhatsApp hides the numbers');
  await expect(note).toBeHidden();
  await popup.getByRole('button', { name: 'have no number' }).click();
  await expect(note).toBeVisible();
});

for (const locale of ['ar', 'en'] as const) {
  test(`every theme fits the popup (${locale})`, async ({ context }) => {
    // One saved person without a number, so the warning is on screen too.
    const stores = demoStores();
    stores.contact.rows.push({ id: '100000000009999@lid', name: 'Lost' } as never);
    await openFakeWhatsApp(context, stores);
    const popup = await openPopup(context);
    for (const theme of THEMES) {
      await popup.evaluate((settings) => localStorage.setItem('contactferry-settings', JSON.stringify(settings)), { locale, theme });
      await popup.reload();
      await expect(popup.getByRole('row').first()).toBeAttached();
      await popup.evaluate(() => document.fonts.ready);
      await exportText(popup, locale === 'ar' ? /^حفظ \d/ : saveButton);
      await expect(popup.getByRole('status')).not.toBeEmpty();
      const size = await popup.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
      expect(size, theme).toEqual([420, 600]);
      await popup.screenshot({ path: `test-results/theme-${locale}-${theme}.png` });
    }
    await popup.getByRole('row').getByRole('button').first().click();
    await popup.screenshot({ path: `test-results/qr-${locale}-night.png` });
    await popup.keyboard.press('Escape');
    await popup.getByRole('tab').nth(1).click();
    await popup.getByRole('button', { name: locale === 'ar' ? 'خيارات أخرى' : 'More options' }).click();
    await popup.screenshot({ path: `test-results/menu-${locale}.png` });
    await popup.getByRole('button', { name: locale === 'ar' ? 'نسخة الإنقاذ' : 'Rescue copy' }).click();
    await popup.screenshot({ path: `test-results/rescue-${locale}-night.png` });
    await popup.keyboard.press('Escape');
    await popup.getByRole('tab').last().click();
    await popup.screenshot({ path: `test-results/compare-${locale}.png` });

    const page = await openPopup(context, 'popup.html?tab=backup');
    await page.setViewportSize({ width: 900, height: 700 });
    await page.evaluate((settings) => localStorage.setItem('contactferry-settings', JSON.stringify(settings)), { locale, theme: 'cards' });
    await page.reload();
    await page.getByRole('heading', { level: 2 }).first().waitFor();
    await page.screenshot({ path: `test-results/compare-tab-${locale}.png` });
    await page.locator('input[type=file]').setInputFiles(vcf('contacts-2024.vcf', '+96550009999', '+965500010000'));
    await page.getByRole('row').first().waitFor({ state: 'attached' });
    await page.screenshot({ path: `test-results/compare-result-${locale}.png` });
  });
}

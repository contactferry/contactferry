import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { chromium, test as base, type BrowserContext, type Page } from '@playwright/test';
import { STORES } from './whatsapp';

declare global {
  interface Window {
    /** How often the popup has reached into the WhatsApp tab, counted by `openFirstPopup`. */
    reads: number;
  }
}

// Chrome upper-cases the drive letter before hashing the path into an id.
const DIST = resolve('dist').replace(/^[a-z]:/, (drive) => drive.toUpperCase());

/** Chrome derives an unpacked extension's id from its path. */
function extensionId(path: string): string {
  const bytes = process.platform === 'win32' ? Buffer.from(path, 'utf16le') : Buffer.from(path);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
  return [...hash].map((digit) => String.fromCharCode(97 + Number.parseInt(digit, 16))).join('');
}

/** A browser with the built extension, where WhatsApp Web is an empty page. */
export const test = base.extend<{ context: BrowserContext }>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      // Lets a machine reuse a Chromium it already has.
      executablePath: process.env.CHROMIUM_PATH || undefined,
      locale: 'en-US',
      viewport: { width: 420, height: 600 },
      args: [`--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`],
    });
    // Nothing may reach the real WhatsApp: every web request is answered here.
    await context.route(/^https?:/, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Fake WhatsApp</title>' }),
    );
    await use(context);
    await context.close();
  },
});

export type Stores = Record<string, { keyPath: string; rows: readonly object[] }>;

export async function openFakeWhatsApp(context: BrowserContext, stores: Stores = STORES): Promise<Page> {
  const page = await context.newPage();
  await page.goto('https://web.whatsapp.com/');
  await page.evaluate((stores) => {
    localStorage.setItem('last-wid-md', '"96559999999:12@c.us"');
    localStorage.setItem('WALid', '"100000000000099:12@lid"');
    return new Promise<void>((done, fail) => {
      const request = indexedDB.open('model-storage', 5);
      request.onupgradeneeded = () => {
        for (const [name, { keyPath, rows }] of Object.entries(stores)) {
          const store = request.result.createObjectStore(name, { keyPath });
          for (const row of rows) store.add(row);
        }
      };
      request.onsuccess = () => { request.result.close(); done(); };
      request.onerror = () => fail(request.error);
    });
  }, stores);
  return page;
}

const popupUrl = (address: string) => `chrome-extension://${extensionId(DIST)}/${address}`;

/** The popup as someone sees it who has just installed the extension. */
export async function openFirstPopup(context: BrowserContext): Promise<Page> {
  const popup = await context.newPage();
  await popup.addInitScript(() => {
    const { executeScript } = chrome.scripting;
    window.reads = 0;
    chrome.scripting.executeScript = ((...args: Parameters<typeof executeScript>) => {
      window.reads++;
      return executeScript(...args);
    }) as typeof executeScript;
  });
  await popup.goto(popupUrl('popup.html'));
  return popup;
}

/** The popup of someone who has already agreed to let it read. */
export async function openPopup(context: BrowserContext, address = 'popup.html'): Promise<Page> {
  const popup = await context.newPage();
  await popup.addInitScript((key) => {
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}');
    localStorage.setItem(key, JSON.stringify({ hasAgreed: true, ...stored }));
  }, 'contactferry-settings');
  await popup.goto(popupUrl(address));
  return popup;
}

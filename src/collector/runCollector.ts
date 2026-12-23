import type { RawSnapshot } from '../domain/types';
import { collect, type CollectResult } from './collect';

export const WHATSAPP_URL = 'https://web.whatsapp.com/';
const SITE_ACCESS = { origins: [`${WHATSAPP_URL}*`] };
const WAKE_TIMEOUT_MS = 20_000;
const WAKE_POLL_MS = 200;

export type ExtractionFailure = 'noTab' | 'noAccess' | Extract<CollectResult, { ok: false }>['reason'];

export type ExtractionResult =
  | { ok: true; snapshot: RawSnapshot }
  | { ok: false; reason: ExtractionFailure };

/** Chrome lets people withdraw an extension's access to a site at any time. */
export const requestSiteAccess = (): Promise<boolean> => chrome.permissions.request(SITE_ACCESS);

async function findWhatsAppTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ url: SITE_ACCESS.origins });
  const awake = tabs.filter((tab) => !tab.discarded);
  return awake.find((tab) => tab.active) ?? awake[0] ?? tabs[0] ?? null;
}

/** Loads a tab that Chrome unloaded to save memory, without switching to it. */
async function wake(tabId: number): Promise<void> {
  await chrome.tabs.reload(tabId);
  const deadline = Date.now() + WAKE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, WAKE_POLL_MS));
    const tab = await chrome.tabs.get(tabId);
    if (!tab.discarded && tab.status === 'complete') return;
  }
}

/** Reads the raw rows from the user's open WhatsApp Web tab. */
export async function runCollector(): Promise<ExtractionResult> {
  try {
    if (!(await chrome.permissions.contains(SITE_ACCESS))) return { ok: false, reason: 'noAccess' };

    const tab = await findWhatsAppTab();
    if (tab?.id === undefined) return { ok: false, reason: 'noTab' };
    if (tab.discarded) await wake(tab.id);

    const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: collect });
    return injection?.result ?? { ok: false, reason: 'readFailed' };
  } catch {
    return { ok: false, reason: 'readFailed' };
  }
}

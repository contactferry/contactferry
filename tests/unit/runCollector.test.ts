import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runCollector } from '../../src/collector/runCollector';
import { FULL_SNAPSHOT } from '../fixtures/whatsapp';

type Tab = Pick<chrome.tabs.Tab, 'id' | 'active' | 'discarded' | 'status'>;

const snapshotResult = { ok: true, snapshot: FULL_SNAPSHOT };
const reload = vi.fn();
const executeScript = vi.fn();

function stubChrome(tabs: Tab[], hasAccess = true): void {
  reload.mockReset().mockImplementation(async (id: number) => {
    const tab = tabs.find((candidate) => candidate.id === id);
    if (tab) Object.assign(tab, { discarded: false, status: 'complete' });
  });
  vi.stubGlobal('chrome', {
    permissions: { contains: async () => hasAccess },
    tabs: { query: async () => tabs, get: async (id: number) => tabs.find((tab) => tab.id === id), reload },
    scripting: { executeScript },
  });
}

beforeEach(() => {
  executeScript.mockReset().mockResolvedValue([{ result: snapshotResult }]);
});

describe('runCollector', () => {
  it('reads the active WhatsApp tab without reloading it', async () => {
    stubChrome([{ id: 1, active: false, discarded: false }, { id: 2, active: true, discarded: false }]);
    expect(await runCollector()).toEqual(snapshotResult);
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 2 } }));
    expect(reload).not.toHaveBeenCalled();
  });

  it('wakes a tab that Chrome put to sleep before reading it', async () => {
    stubChrome([{ id: 7, active: false, discarded: true, status: 'unloaded' }]);
    expect(await runCollector()).toEqual(snapshotResult);
    expect(reload).toHaveBeenCalledWith(7);
  });

  it('prefers a loaded tab to a sleeping one', async () => {
    stubChrome([{ id: 7, active: false, discarded: true }, { id: 8, active: false, discarded: false }]);
    await runCollector();
    expect(reload).not.toHaveBeenCalled();
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 8 } }));
  });

  it('tells a closed tab, withdrawn access and a failed read apart', async () => {
    stubChrome([]);
    expect(await runCollector()).toEqual({ ok: false, reason: 'noTab' });
    stubChrome([], false);
    expect(await runCollector()).toEqual({ ok: false, reason: 'noAccess' });
    stubChrome([{ id: 1, active: true, discarded: false }]);
    executeScript.mockRejectedValue(new Error('no frame'));
    expect(await runCollector()).toEqual({ ok: false, reason: 'readFailed' });
  });
});

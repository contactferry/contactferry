const requestedView = new URLSearchParams(location.search).get('tab');

/** The same page opened as a tab, which stays open while a file is chosen. */
export const IS_FULL_TAB = requestedView !== null;

/** Which view to start with, as asked for in the address. */
export const REQUESTED_VIEW = requestedView;

export const openFullTab = (view = ''): void =>
  void chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?tab=${view}`) });

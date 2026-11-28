'use strict';

// Crosshair everywhere while picking; iframes stop swallowing the mouse so
// clicks on embeds (videos, ads) are caught by the picker instead.
const PICKING_CSS =
  'html, html * { cursor: crosshair !important; }' +
  'iframe, embed, object { pointer-events: none !important; }';

// One click on the toolbar icon starts the picker. Clicking again cancels it.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab || tab.id == null) return;
  const target = { tabId: tab.id };

  try {
    const [probe] = await chrome.scripting.executeScript({
      target,
      func: () => {
        if (window.__qcpPicker) { window.__qcpPicker.cancel(); return true; }
        return false;
      },
    });
    if (probe && probe.result) return;

    await chrome.scripting.executeScript({ target, files: ['picker.js'] });
    await chrome.scripting.executeScript({ target, func: () => window.__qcpStart() });
  } catch (err) {
    // Restricted pages (chrome://, Web Store, file:// without access, …).
    flashError(tab.id, err);
  }
});

// Requests from picker.js running in the page.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tab = sender.tab;
  if (!tab || !msg) return;

  if (msg.type === 'qcp-capture') {
    chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' })
      .then((dataUrl) => sendResponse({ dataUrl }))
      .catch((err) => sendResponse({ error: String((err && err.message) || err) }));
    return true; // async response
  }

  if (msg.type === 'qcp-cursor') {
    const opts = { target: { tabId: tab.id, frameIds: [sender.frameId || 0] }, css: PICKING_CSS };
    (msg.on ? chrome.scripting.insertCSS(opts) : chrome.scripting.removeCSS(opts)).catch(() => {});
  }
});

function flashError(tabId, err) {
  console.warn('[Quick Color Picker]', err);
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#FF6B6B' }).catch(() => {});
  chrome.action.setBadgeText({ tabId, text: '!' }).catch(() => {});
  chrome.action.setTitle({ tabId, title: "Can't pick on this page: Chrome blocks extensions here." }).catch(() => {});
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    chrome.action.setTitle({ tabId, title: 'Pick a color' }).catch(() => {});
  }, 3000);
}

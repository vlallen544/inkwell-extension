import { defaultModel, reviewText, rewriteText } from "./core/gemini.js";

const defaults = { apiKey: "", model: defaultModel, enabled: true, autoCheck: false, disabledSites: [] };
const storageReady = chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
async function getSettings() {
  await storageReady;
  return chrome.storage.local.get(defaults);
}

function hostname(url) {
  try { return new URL(url).hostname; } catch { return ""; }
}
function isEnabled(settings, sender, topHost) {
  const sites = [hostname(sender.url), hostname(sender.tab?.url), topHost];
  return settings.enabled && !sites.some(site => settings.disabledSites.includes(site));
}

async function handle(message, sender) {
  const settings = await getSettings();
  const fromExtension = sender.url?.startsWith(chrome.runtime.getURL(""));
  const enabled = isEnabled(settings, sender, message.topHost);
  const options = { apiKey: settings.apiKey, model: settings.model };
  switch (message.type) {
    case "settings":
      return { enabled, autoCheck: settings.autoCheck, configured: Boolean(settings.apiKey.trim()) };
    case "review":
      if (!enabled) throw new Error("Inkwell is paused on this website.");
      return reviewText({ ...options, text: message.text });
    case "rewrite":
      if (!enabled) throw new Error("Inkwell is paused on this website.");
      return { text: await rewriteText({ ...options, text: message.text, mode: message.mode }) };
    case "test":
      if (!fromExtension) throw new Error("Unavailable.");
      await reviewText({ ...options, text: "This sentence have a small error." });
      return { connected: true };
    case "openSettings":
      await chrome.runtime.openOptionsPage();
      return {};
    case "settingsChanged":
      if (!fromExtension) throw new Error("Unavailable.");
      for (const tab of await chrome.tabs.query({})) {
        if (tab.id !== undefined) chrome.tabs.sendMessage(tab.id, { type: "refreshSettings" }).catch(() => {});
      }
      return {};
    default:
      throw new Error("Unknown Inkwell action.");
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !message || typeof message.type !== "string") return;
  handle(message, sender).then(
    result => sendResponse({ ok: true, ...result }),
    error => sendResponse({ ok: false, error: error.message || "Something went wrong." })
  );
  return true;
});

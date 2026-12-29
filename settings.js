import { defaultModel, validateModel } from "./core/gemini.js";

const $ = id => document.getElementById(id);
const apiKey = $("api-key");
const model = $("model");
const enabled = $("enabled");
const autoCheck = $("auto-check");
const pausedSite = $("paused-site");
const status = $("connection-status");
const message = $("message");
let activeHost = "";
let disabledSites = [];

async function notify() {
  await chrome.runtime.sendMessage({ type: "settingsChanged" });
}

function setStatus(configured, verified = false) {
  status.classList.toggle("ready", configured);
  const dot = document.createElement("i");
  status.replaceChildren(dot, document.createTextNode(verified ? "Connected" : configured ? "Key saved" : "Not set up"));
}

function showMessage(text, error = false) {
  message.textContent = text;
  message.classList.toggle("error", error);
  message.hidden = !text;
}

async function saveConnection() {
  const key = apiKey.value.trim();
  const modelId = model.value.trim();
  if (!validateModel(modelId)) throw new Error("Enter a valid Gemini model ID.");
  await chrome.storage.local.set({ apiKey: key, model: modelId });
  setStatus(Boolean(key));
  await notify();
  return Boolean(key);
}

function renderSites() {
  $("blocked-sites").hidden = !disabledSites.length;
  const list = $("site-list");
  list.replaceChildren();
  for (const site of disabledSites) {
    const row = document.createElement("div");
    row.className = "site-item";
    const name = document.createElement("span");
    name.textContent = site;
    const resume = document.createElement("button");
    resume.textContent = "Resume";
    resume.type = "button";
    resume.addEventListener("click", () => changeSite(site, false));
    row.append(name, resume);
    list.append(row);
  }
  pausedSite.checked = disabledSites.includes(activeHost);
}

async function changeSite(site, pause) {
  const saved = await chrome.storage.local.get({ disabledSites: [] });
  disabledSites = saved.disabledSites.filter(host => host !== site);
  if (pause) disabledSites.push(site);
  await chrome.storage.local.set({ disabledSites });
  renderSites();
  await notify();
}

async function init() {
  const settings = await chrome.storage.local.get({ apiKey: "", model: defaultModel, enabled: true, autoCheck: false, disabledSites: [] });
  apiKey.value = settings.apiKey;
  model.value = settings.model;
  enabled.checked = settings.enabled;
  autoCheck.checked = settings.autoCheck;
  disabledSites = settings.disabledSites;
  setStatus(Boolean(settings.apiKey));
  const ownTab = await chrome.tabs.getCurrent();
  if (ownTab) document.body.classList.add("full");
  else {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try {
      const url = new URL(tab.url);
      if (url.protocol === "https:" || url.protocol === "http:") {
        activeHost = url.hostname;
        $("current-site").textContent = activeHost;
        $("site-row").hidden = false;
      }
    } catch { /* Restricted or browser-owned pages have no editor. */ }
  }
  renderSites();
}

$("connection-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const configured = await saveConnection();
    showMessage(configured ? "Settings saved locally." : "API key removed.");
  } catch (error) {
    showMessage(error.message, true);
  }
});

$("test").addEventListener("click", async () => {
  $("test").disabled = true;
  $("save").disabled = true;
  showMessage("Testing the Gemini connection…");
  try {
    if (!await saveConnection()) throw new Error("Enter your Gemini API key first.");
    const result = await chrome.runtime.sendMessage({ type: "test" });
    if (!result?.ok) throw new Error(result?.error || "Could not connect to Gemini.");
    setStatus(true, true);
    showMessage("Connected. Gemini is ready to review your writing.");
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    $("test").disabled = false;
    $("save").disabled = false;
  }
});

$("reveal").addEventListener("click", () => {
  const show = apiKey.type === "password";
  apiKey.type = show ? "text" : "password";
  $("reveal").textContent = show ? "Hide" : "Show";
  $("reveal").setAttribute("aria-label", show ? "Hide API key" : "Show API key");
});

enabled.addEventListener("change", async () => {
  await chrome.storage.local.set({ enabled: enabled.checked });
  await notify();
});
autoCheck.addEventListener("change", async () => {
  await chrome.storage.local.set({ autoCheck: autoCheck.checked });
  await notify();
});
pausedSite.addEventListener("change", () => changeSite(activeHost, pausedSite.checked));
$("open-options").addEventListener("click", () => chrome.runtime.openOptionsPage());
init().catch(error => showMessage(error.message, true));

const $ = (id) => document.getElementById(id);

const SAMPLE = {
  site: "https://ec-lisboa.itamaraty.gov.br",
  condition: "disappears",
  targetText: "Não há horários disponíveis no momento. Tente novamente mais tarde!",
  sessionText: "Senha",
  interval: 30,
};

let activeTab = null;
let currentSettings = null;
let statusTicker = null;

function showMessage(text, kind = "error") {
  const el = $("message");
  el.textContent = text;
  el.dataset.kind = kind;
  el.hidden = false;
}

function clearMessage() {
  $("message").hidden = true;
}

function setEnabledUI(enabled) {
  const pill = $("statePill");
  pill.textContent = enabled ? "On" : "Off";
  pill.dataset.state = enabled ? "on" : "off";
  $("save").textContent = enabled ? "Save & restart" : "Start watching";
}

function updateHint() {
  $("targetHint").textContent =
    $("condition").value === "appears"
      ? "Keep reloading until this text shows up on the page."
      : "Keep reloading until this text is gone from the page (for example, a “no slots available” message).";
}

function updateVolumeLabel() {
  $("volumeValue").textContent = `${$("volume").value}%`;
  $("volumeRow").hidden = !$("sound").checked;
}

function readForm() {
  const site = WC.normalizeSite($("site").value);
  const targetText = $("target").value.trim();
  if (!targetText) throw new Error("Enter the text to watch for.");

  const interval = Number($("interval").value);
  if (!Number.isFinite(interval)) throw new Error("Enter a reload interval in seconds.");
  const jitter = Number($("jitter").value);
  if (!Number.isFinite(jitter) || jitter < 0) throw new Error("The random delay must be zero or more.");

  return {
    site,
    condition: $("condition").value,
    targetText,
    sessionText: $("session").value.trim(),
    interval: Math.min(86400, Math.max(3, Math.round(interval))),
    jitter: Math.min(600, Math.round(jitter)),
    sound: $("sound").checked,
    volume: Number($("volume").value),
    notify: $("notify").checked,
    showBadge: $("showBadge").checked,
  };
}

function fillForm(settings) {
  $("site").value = settings.site || "";
  $("condition").value = settings.condition || "disappears";
  $("target").value = settings.targetText || "";
  $("session").value = settings.sessionText || "";
  $("interval").value = settings.interval ?? 30;
  $("jitter").value = settings.jitter ?? 0;
  $("sound").checked = settings.sound !== false;
  $("volume").value = settings.volume ?? 150;
  $("notify").checked = settings.notify !== false;
  $("showBadge").checked = settings.showBadge !== false;
  updateHint();
  updateVolumeLabel();
}

async function loadStatus() {
  const { status } = await chrome.storage.local.get({ status: null });
  const card = $("statusCard");
  if (!status) {
    card.hidden = true;
    return;
  }

  card.hidden = false;
  $("statusDot").dataset.state = status.state;

  const labels = {
    watching: "Watching…",
    found: "Condition met",
    expired: "Session expired",
    stopped: "Stopped",
  };
  $("statusLabel").textContent = labels[status.state] || "Status";

  let detail = status.site ? new URL(status.site).host : "";
  if (status.state === "watching" && status.nextReloadAt) {
    const seconds = Math.max(0, Math.ceil((status.nextReloadAt - Date.now()) / 1000));
    detail += ` · next reload in ${seconds}s`;
  } else if (status.message) {
    detail += ` · ${status.message}`;
  }
  $("statusDetail").textContent = detail;
}

async function onSave(event) {
  event.preventDefault();
  clearMessage();

  let settings;
  try {
    settings = readForm();
  } catch (error) {
    showMessage(error.message);
    return;
  }

  // This must be the first await in the click/submit gesture, otherwise
  // Chrome rejects the permission prompt.
  let granted;
  try {
    granted = await chrome.permissions.request({
      origins: [WC.hostPattern(settings.site)],
    });
  } catch (error) {
    showMessage(`Could not request access: ${error.message}`);
    return;
  }
  if (!granted) {
    showMessage("Access to that site was denied, so the watcher cannot run.");
    return;
  }

  const previousSite = currentSettings?.site;
  settings = { ...settings, enabled: true };
  await chrome.storage.sync.set(settings);
  let response;
  try {
    response = await chrome.runtime.sendMessage({ type: "configure", settings });
  } catch (error) {
    showMessage(`Could not start the watcher: ${error.message}`);
    return;
  }
  if (!response?.ok) {
    showMessage(response?.error || "Could not register the watcher.");
    return;
  }

  if (previousSite && previousSite !== settings.site) {
    try {
      const oldTabs = await chrome.tabs.query({ url: WC.hostPattern(previousSite) });
      for (const oldTab of oldTabs) {
        chrome.tabs.sendMessage(oldTab.id, { type: "stop" }).catch(() => {});
      }
    } catch {
      // The previous site's permission may already be gone.
    }
  }

  currentSettings = settings;
  setEnabledUI(true);

  if (activeTab?.id && activeTab.url && WC.siteMatches(activeTab.url, settings.site)) {
    chrome.scripting
      .executeScript({
        target: { tabId: activeTab.id },
        files: ["common.js", "content.js"],
      })
      .catch(() => {
        showMessage("Saved. Reload this tab once so the watcher can start.", "ok");
      });
  }

  showMessage(`Watching ${new URL(settings.site).host}.`, "ok");
  loadStatus();
}

async function onStop() {
  clearMessage();
  const settings = currentSettings || (await chrome.storage.sync.get(WC.DEFAULTS));
  await chrome.storage.sync.set({ enabled: false });
  chrome.runtime
    .sendMessage({ type: "configure", settings: { ...settings, enabled: false } })
    .catch(() => {});

  if (settings.site) {
    try {
      const tabs = await chrome.tabs.query({ url: WC.hostPattern(settings.site) });
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, { type: "stop" }).catch(() => {});
      }
    } catch {
      // No permission for the site anymore; nothing to stop in tabs.
    }
  }

  setEnabledUI(false);
  showMessage("Watcher stopped.", "ok");
  loadStatus();
}

async function init() {
  const [settings, tabs] = await Promise.all([
    chrome.storage.sync.get(WC.DEFAULTS),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ]);

  activeTab = tabs[0];
  currentSettings = settings;
  fillForm(settings);

  if (!settings.site) {
    try {
      const url = new URL(activeTab?.url || "");
      if (url.protocol === "http:" || url.protocol === "https:") {
        $("site").value = url.origin;
      }
    } catch {
      // New tab or a browser page.
    }
  }

  setEnabledUI(settings.enabled);
  loadStatus();
  statusTicker = setInterval(loadStatus, 1000);
}

$("form").addEventListener("submit", onSave);
$("stop").addEventListener("click", onStop);
$("condition").addEventListener("change", updateHint);
$("sound").addEventListener("change", updateVolumeLabel);
$("volume").addEventListener("input", updateVolumeLabel);

$("useCurrent").addEventListener("click", () => {
  try {
    const url = new URL(activeTab?.url || "");
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error();
    }
    $("site").value = url.origin;
    showMessage(`Using ${url.origin}.`, "ok");
  } catch {
    showMessage("Open the site you want to watch in the current tab first.");
  }
});

$("testSound").addEventListener("click", () => {
  chrome.runtime
    .sendMessage({ type: "test-sound", volume: Number($("volume").value) })
    .catch(() => showMessage("Could not play the sound."));
});

$("sample").addEventListener("click", () => {
  fillForm({ ...WC.DEFAULTS, ...SAMPLE });
  showMessage("Sample loaded. Start watching while that page is open.", "ok");
});

window.addEventListener("unload", () => clearInterval(statusTicker));

init();

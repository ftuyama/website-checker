importScripts("common.js");

const SCRIPT_ID = "website-checker";
let creatingOffscreen = null;

async function unregisterWatcher() {
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  } catch {
    // Nothing registered yet.
  }
}

async function syncRegistration(settings) {
  await unregisterWatcher();
  if (!settings?.enabled || !settings?.site) return;

  await chrome.scripting.registerContentScripts([
    {
      id: SCRIPT_ID,
      matches: [WC.hostPattern(settings.site)],
      js: ["common.js", "content.js"],
      runAt: "document_idle",
      persistAcrossSessions: true,
    },
  ]);
}

async function loadSettings() {
  return chrome.storage.sync.get(WC.DEFAULTS);
}

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: "offscreen.html",
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Play an alert sound when the watched page changes.",
      })
      .finally(() => {
        creatingOffscreen = null;
      });
  }
  await creatingOffscreen;
}

async function playSound(volume) {
  await ensureOffscreen();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await chrome.runtime.sendMessage({ type: "play-sound", volume });
      return;
    } catch {
      // The offscreen document may still be wiring up its listener.
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

async function handleAlert({ kind, title, message, sound, volume, notify }) {
  if (notify) {
    chrome.notifications.create("", {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: title || "Website Checker",
      message: message || "The page changed.",
      priority: 2,
      requireInteraction: true,
      silent: true,
    });
  }
  if (sound) await playSound(volume);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "configure") {
    syncRegistration(msg.settings).then(
      () => sendResponse({ ok: true }),
      (error) => sendResponse({ ok: false, error: error.message }),
    );
    return true;
  }
  if (msg?.type === "alert") {
    handleAlert(msg).catch(() => {});
    return false;
  }
  if (msg?.type === "test-sound") {
    playSound(msg.volume);
    return false;
  }
  return false;
});

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await loadSettings();
  await syncRegistration(settings).catch(() => {});
});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await loadSettings();
  await syncRegistration(settings).catch(() => {});
});

chrome.permissions.onRemoved.addListener(async (removed) => {
  if (!removed.origins?.length) return;
  const settings = await loadSettings();
  if (!settings.site) return;
  const stillGranted = await chrome.permissions.contains({
    origins: [WC.hostPattern(settings.site)],
  });
  if (stillGranted) return;
  await chrome.storage.sync.set({ enabled: false });
  await unregisterWatcher();
});

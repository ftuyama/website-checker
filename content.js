(() => {
  // A fresh injection (new page load or a manual "start") replaces the
  // previous watcher instead of leaving a second timer running.
  window.__websiteChecker?.stop("stopped");

  const state = {
    settings: null,
    stopped: false,
    reloadTimer: null,
    tickTimer: null,
    overlay: null,
    nextReloadAt: 0,
    finished: false,
  };

  function saveStatus(status, message, extra = {}) {
    chrome.storage.local.set({
      status: {
        state: status,
        site: state.settings?.site || location.origin,
        message,
        lastCheck: Date.now(),
        ...extra,
      },
    });
  }

  function truncate(text, limit = 70) {
    const clean = String(text).replace(/\s+/g, " ").trim();
    return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
  }

  function clearTimers() {
    clearTimeout(state.reloadTimer);
    clearInterval(state.tickTimer);
    state.reloadTimer = null;
    state.tickTimer = null;
  }

  function ensureOverlay() {
    if (state.overlay || !state.settings.showBadge) return;
    if (!document.documentElement) return;

    const host = document.createElement("div");
    host.style.cssText =
      "position:fixed;right:16px;bottom:16px;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `
      <style>
        .pill {
          display: flex;
          align-items: center;
          gap: 10px;
          box-sizing: border-box;
          max-width: 340px;
          padding: 10px 12px;
          border-radius: 999px;
          background: #101828;
          color: #f2f4f7;
          box-shadow: 0 8px 24px rgba(0, 0, 0, .28);
          font: 500 13px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .dot {
          flex: none;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #f79009;
          animation: pulse 1.6s ease-in-out infinite;
        }
        .pill[data-state="found"] .dot {
          background: #12b76a;
          animation: none;
        }
        .pill[data-state="expired"] .dot {
          background: #f04438;
          animation: none;
        }
        .pill[data-state="stopped"] .dot {
          background: #98a2b3;
          animation: none;
        }
        .text {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        button {
          flex: none;
          padding: 4px 9px;
          border: 1px solid rgba(255, 255, 255, .22);
          border-radius: 999px;
          background: transparent;
          color: inherit;
          font: inherit;
          font-size: 12px;
          cursor: pointer;
        }
        button:hover {
          background: rgba(255, 255, 255, .12);
        }
        @keyframes pulse {
          50% { opacity: .35; }
        }
      </style>
      <div class="pill" data-state="watching">
        <span class="dot"></span>
        <span class="text">Starting…</span>
        <button type="button">Stop</button>
      </div>
    `;

    const pill = root.querySelector(".pill");
    const text = root.querySelector(".text");
    const button = root.querySelector("button");
    button.addEventListener("click", () => {
      if (state.finished || state.stopped) {
        host.remove();
        state.overlay = null;
        return;
      }
      stop("stopped", "Paused from the page.");
      pill.dataset.state = "stopped";
      text.textContent = "Paused";
      button.textContent = "Close";
    });

    document.documentElement.appendChild(host);
    state.overlay = { host, pill, text, button };
  }

  function renderOverlay() {
    if (!state.overlay) return;
    const seconds = Math.max(0, Math.ceil((state.nextReloadAt - Date.now()) / 1000));
    state.overlay.text.textContent = `Refreshing in ${seconds}s`;
  }

  function setOverlayResult(status, message) {
    ensureOverlay();
    if (!state.overlay) return;
    state.overlay.pill.dataset.state = status;
    state.overlay.text.textContent = message;
    state.overlay.button.textContent = "Close";
  }

  function schedule(lastCheck) {
    const settings = state.settings;
    const base = Math.min(86400, Math.max(3, Number(settings.interval) || 30));
    const jitter = Math.max(0, Number(settings.jitter) || 0);
    const delay = base + (jitter ? Math.floor(Math.random() * (jitter + 1)) : 0);

    state.nextReloadAt = Date.now() + delay * 1000;
    saveStatus("watching", `Refreshing every ${base}s`, {
      lastCheck,
      nextReloadAt: state.nextReloadAt,
    });
    ensureOverlay();
    renderOverlay();

    clearInterval(state.tickTimer);
    state.tickTimer = setInterval(renderOverlay, 500);
    state.reloadTimer = setTimeout(() => location.reload(), delay * 1000);
  }

  function finish(status, message) {
    state.finished = true;
    clearTimers();
    saveStatus(status, message);
    setOverlayResult(status, message);
    chrome.runtime.sendMessage({
      type: "alert",
      kind: status,
      title:
        status === "found" ? "Website Checker: match found" : "Website Checker: session expired",
      message: `${message} — ${location.host}`,
      sound: state.settings.sound,
      volume: state.settings.volume,
      notify: state.settings.notify,
    }).catch(() => {});
  }

  function stop(status, message) {
    state.stopped = true;
    clearTimers();
    saveStatus(status, message);
    if (state.overlay) {
      state.overlay.pill.dataset.state = status;
      state.overlay.text.textContent = message;
      state.overlay.button.textContent = "Close";
    }
  }

  function check() {
    if (state.stopped) return;

    const settings = state.settings;
    const text = document.body ? document.body.innerText : "";
    const lastCheck = Date.now();

    if (settings.sessionText && text.includes(settings.sessionText)) {
      finish("expired", "Session expired — log in again.");
      return;
    }

    const present = Boolean(settings.targetText) && text.includes(settings.targetText);
    // An empty/garbled body (network error, challenge page) should not look
    // like the target text disappeared.
    const usable = text.trim().length > 20;
    const found =
      settings.condition === "appears" ? present : !present && usable;

    if (found) {
      const message =
        settings.condition === "appears"
          ? `Found "${truncate(settings.targetText)}"`
          : `"${truncate(settings.targetText)}" is gone`;
      finish("found", message);
      return;
    }

    schedule(lastCheck);
  }

  function onMessage(msg) {
    if (msg?.type === "stop") stop("stopped", "Stopped.");
  }

  async function start() {
    state.settings = await chrome.storage.sync.get(WC.DEFAULTS);
    if (!state.settings.enabled) return;
    if (!WC.siteMatches(location.href, state.settings.site)) return;
    if (!state.settings.targetText) return;

    chrome.runtime.onMessage.addListener(onMessage);
    check();
  }

  window.__websiteChecker = {
    stop(status = "stopped", message = "Stopped.") {
      stop(status, message);
      chrome.runtime.onMessage.removeListener(onMessage);
    },
  };

  start().catch(() => {});
})();
